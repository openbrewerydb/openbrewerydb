#!/usr/bin/env bash
# Isolated regression tests for release.sh; not part of routine releases.
set -euo pipefail

project_root="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
real_git="$(command -v git)"
export HOME="$tmp/home"
export GIT_CONFIG_NOSYSTEM=1
export GIT_AUTHOR_NAME="Release Test"
export GIT_AUTHOR_EMAIL="release@example.invalid"
export GIT_COMMITTER_NAME="Release Test"
export GIT_COMMITTER_EMAIL="release@example.invalid"
export GIT_AUTHOR_DATE="2026-01-01T00:00:00Z"
export GIT_COMMITTER_DATE="2026-01-01T00:00:00Z"
mkdir -p "$HOME" "$tmp/template/src" "$tmp/template/bin" "$tmp/template/data"
cp "$project_root/src/release.sh" "$tmp/template/src/release.sh"

cat > "$tmp/template/src/release-notes.ts" <<'EOF'
if (process.env.FAIL_NOTES === "1") process.exit(1);
console.log("notes");
EOF

cat > "$tmp/template/bin/npm" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
[ "${FAIL_NPM:-}" != 1 ] || exit 1
if [ "${1:-} ${2:-}" = "run workflow:maintain" ]; then
  [ "${FAIL_MAINTAIN:-}" != 1 ] || exit 1
  if [ "${CHANGE_OUTPUT:-}" = 1 ] && [ ! -f .fake-change ]; then
    printf 'change\n' >> README.md
    printf 'change\n' >> breweries.csv
    : > .fake-change
  fi
  [ "${UNEXPECTED_OUTPUT:-}" != 1 ] || : > unexpected.txt
fi
EOF

cat > "$tmp/template/bin/git" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
if [ "${1:-}" = fetch ]; then
  if [ -f .git/release-fetch-observed ]; then
    if [ "${RACE_BRANCH:-}" = 1 ]; then
      "$REAL_GIT" --git-dir="$RACE_ORIGIN" update-ref refs/heads/master "$RACE_HEAD"
    fi
    if [ -n "${RACE_TAG:-}" ]; then
      "$REAL_GIT" --git-dir="$RACE_ORIGIN" show-ref --verify --quiet "refs/tags/$RACE_TAG" ||
        "$REAL_GIT" --git-dir="$RACE_ORIGIN" tag -a "$RACE_TAG" -m "Release $RACE_TAG" "$RACE_TAG_TARGET"
    fi
  else
    : > .git/release-fetch-observed
  fi
fi
exec "$REAL_GIT" "$@"
EOF
chmod +x "$tmp/template/bin/npm" "$tmp/template/bin/git"

printf 'readme\n' > "$tmp/template/README.md"
printf 'id,name\na,A\n' > "$tmp/template/breweries.csv"
printf '{}\n' > "$tmp/template/breweries.json"
printf 'sql\n' > "$tmp/template/breweries.sql"
printf 'license\n' > "$tmp/template/LICENSE"
printf 'id,name\na,A\n' > "$tmp/template/data/region.csv"
printf 'dist/\nrelease-notes.md\n.fake-change\n' > "$tmp/template/.gitignore"

fail() {
  echo "release check failed: $*" >&2
  [ -z "${command_output:-}" ] || printf '%s\n' "$command_output" >&2
  exit 1
}

assert_eq() {
  [ "$1" = "$2" ] || fail "expected '$1' to equal '$2'"
}

assert_contains() {
  [[ "$1" == *"$2"* ]] || fail "output did not contain '$2'"
}

expect_success() {
  if ! command_output="$("$@" 2>&1)"; then
    fail "command failed: $*"
  fi
}

expect_fail() {
  if command_output="$("$@" 2>&1)"; then
    fail "command unexpectedly succeeded: $*"
  fi
}

in_fixture() {
  (cd "$work" && PATH="$work/bin:$PATH" REAL_GIT="$real_git" "$@")
}

release_input() {
  local input="$1"
  shift
  printf '%s\n' "$input" | in_fixture "$@"
}

remote_head() {
  "$real_git" --git-dir="$origin" rev-parse refs/heads/master
}

assert_remote_head() {
  assert_eq "$(remote_head)" "$1"
}

assert_remote_tag() {
  "$real_git" --git-dir="$origin" show-ref --verify --quiet "refs/tags/$1" || fail "missing remote tag $1"
}

assert_no_remote_tag() {
  ! "$real_git" --git-dir="$origin" show-ref --verify --quiet "refs/tags/$1" || fail "unexpected remote tag $1"
}

new_fixture() {
  local name="$1"
  work="$tmp/$name.work"
  origin="$tmp/$name.origin.git"
  base_tag="v$(date -u +%Y.%m.%d)"
  "$real_git" init --bare -q -b master "$origin"
  "$real_git" init -q -b master "$work"
  cp -R "$tmp/template/." "$work/"
  (cd "$work" && "$real_git" add . && "$real_git" commit -qm initial)
  (cd "$work" && "$real_git" remote add origin "$origin" && "$real_git" push -q origin master)
  (cd "$work" && "$real_git" symbolic-ref refs/remotes/origin/HEAD refs/remotes/origin/master)
  cat > "$origin/hooks/pre-receive" <<'EOF'
#!/usr/bin/env bash
while read -r _ _ ref; do
  case "$ref" in
    refs/heads/master) [ ! -f "$GIT_DIR/reject-branch" ] || exit 1 ;;
    refs/tags/*) [ ! -f "$GIT_DIR/reject-tag" ] || exit 1 ;;
  esac
done
EOF
  chmod +x "$origin/hooks/pre-receive"
  original_head="$(remote_head)"
  assert_eq "$(in_fixture "$real_git" remote get-url origin)" "$origin"
}

publish_tag() {
  in_fixture "$real_git" tag -a "$1" -m "Release $1"
  in_fixture "$real_git" push -q origin "refs/tags/$1:refs/tags/$1"
}

new_fixture dry-base
expect_success in_fixture bash src/release.sh tag --dry-run
assert_contains "$command_output" "$base_tag"
assert_no_remote_tag "$base_tag"
assert_remote_head "$original_head"

new_fixture dry-suffixes
publish_tag "$base_tag"
publish_tag "$base_tag.1"
expect_success in_fixture bash src/release.sh tag --dry-run
assert_contains "$command_output" "$base_tag.2"
assert_no_remote_tag "$base_tag.2"

new_fixture unknown-option
expect_fail in_fixture bash src/release.sh tag --dry-rnu
assert_no_remote_tag "$base_tag"
assert_remote_head "$original_head"

new_fixture dirty-tree
: > "$work/untracked.txt"
expect_fail in_fixture bash src/release.sh tag --dry-run
assert_no_remote_tag "$base_tag"
assert_remote_head "$original_head"

new_fixture wrong-branch
in_fixture "$real_git" checkout -qb feature
expect_fail in_fixture bash src/release.sh tag --dry-run
assert_no_remote_tag "$base_tag"
assert_remote_head "$original_head"

new_fixture ahead-of-origin
printf 'local\n' >> "$work/README.md"
in_fixture "$real_git" add README.md
in_fixture "$real_git" commit -qm local
expect_fail in_fixture bash src/release.sh tag --dry-run
assert_no_remote_tag "$base_tag"
assert_remote_head "$original_head"

new_fixture missing-origin-head
in_fixture "$real_git" symbolic-ref -d refs/remotes/origin/HEAD
expect_fail in_fixture bash src/release.sh tag --dry-run
assert_no_remote_tag "$base_tag"

new_fixture invalid-calendar-tag
expect_fail in_fixture bash src/release.sh check v2026.02.31
assert_remote_head "$original_head"

new_fixture lightweight-tag
in_fixture "$real_git" tag "$base_tag"
expect_fail in_fixture bash src/release.sh tag --dry-run
assert_no_remote_tag "$base_tag"

new_fixture wrong-tag-message
in_fixture "$real_git" tag -a "$base_tag" -m wrong
expect_fail in_fixture bash src/release.sh tag --dry-run
assert_no_remote_tag "$base_tag"

new_fixture old-unpublished-tag
in_fixture "$real_git" tag -a v2026.01.01 -m "Release v2026.01.01"
expect_success in_fixture bash src/release.sh tag --dry-run
assert_contains "$command_output" "annotated tag v2026.01.01"
assert_no_remote_tag v2026.01.01
assert_no_remote_tag "$base_tag"

new_fixture multiple-unpublished-tags
in_fixture "$real_git" tag -a v2026.01.01 -m "Release v2026.01.01"
in_fixture "$real_git" tag -a v2026.01.02 -m "Release v2026.01.02"
expect_fail in_fixture bash src/release.sh tag --dry-run
assert_no_remote_tag v2026.01.01
assert_no_remote_tag v2026.01.02

new_fixture generation-failure
expect_fail in_fixture env FAIL_NPM=1 bash src/release.sh release
assert_remote_head "$original_head"
assert_no_remote_tag "$base_tag"

new_fixture unexpected-output
expect_fail in_fixture env UNEXPECTED_OUTPUT=1 bash src/release.sh release
assert_remote_head "$original_head"
assert_no_remote_tag "$base_tag"

new_fixture build-failure
expect_fail in_fixture env FAIL_NOTES=1 bash src/release.sh release
assert_remote_head "$original_head"
assert_no_remote_tag "$base_tag"

new_fixture confirmation-and-resume
expect_fail release_input wrong bash src/release.sh release
assert_remote_head "$original_head"
assert_no_remote_tag "$base_tag"
expect_success release_input "$base_tag" bash src/release.sh release
assert_remote_tag "$base_tag"
assert_remote_head "$original_head"

new_fixture changed-release
in_fixture "$real_git" tag -a local-only -m local
expect_success release_input "$base_tag" env CHANGE_OUTPUT=1 GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=push.followTags GIT_CONFIG_VALUE_0=true bash src/release.sh release
assert_remote_tag "$base_tag"
assert_no_remote_tag local-only
assert_eq "$(remote_head)" "$(in_fixture "$real_git" rev-parse HEAD)"
assert_eq "$(in_fixture "$real_git" log -1 --format=%s)" "chore: release $base_tag"
release_head="$(remote_head)"
expect_success release_input "$base_tag.1" bash src/release.sh release
assert_remote_tag "$base_tag.1"
assert_remote_head "$release_head"
assert_eq "$(in_fixture "$real_git" rev-list --count HEAD)" 2

new_fixture branch-push-failure
: > "$origin/reject-branch"
expect_fail release_input "$base_tag" env CHANGE_OUTPUT=1 bash src/release.sh release
assert_remote_head "$original_head"
assert_no_remote_tag "$base_tag"

new_fixture tag-push-resume
: > "$origin/reject-tag"
expect_fail release_input "$base_tag" bash src/release.sh release
assert_remote_head "$original_head"
assert_no_remote_tag "$base_tag"
rm "$origin/reject-tag"
expect_success release_input "$base_tag" env FAIL_MAINTAIN=1 bash src/release.sh release
assert_remote_tag "$base_tag"
assert_no_remote_tag "$base_tag.1"
assert_remote_head "$original_head"

new_fixture branch-race
race_clone="$tmp/branch-race.clone"
"$real_git" clone -q "$origin" "$race_clone"
printf 'race\n' > "$race_clone/race.txt"
(cd "$race_clone" && "$real_git" add race.txt && "$real_git" commit -qm race)
race_head="$(cd "$race_clone" && "$real_git" rev-parse HEAD)"
(cd "$race_clone" && "$real_git" push -q origin HEAD:refs/heads/race)
expect_fail release_input "$base_tag" env RACE_BRANCH=1 RACE_HEAD="$race_head" RACE_ORIGIN="$origin" bash src/release.sh release
assert_remote_head "$race_head"
assert_no_remote_tag "$base_tag"

new_fixture tag-race
expect_fail release_input "$base_tag" env RACE_TAG="$base_tag" RACE_TAG_TARGET="$original_head" RACE_ORIGIN="$origin" bash src/release.sh release
assert_remote_head "$original_head"
assert_remote_tag "$base_tag"
assert_no_remote_tag "$base_tag.1"

new_fixture ci-tag-check
publish_tag "$base_tag"
expect_success in_fixture bash src/release.sh check "$base_tag"
assert_remote_head "$original_head"

printf 'release checks passed\n'
