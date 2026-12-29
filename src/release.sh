#!/usr/bin/env bash
# Release tooling for Open Brewery DB. Forge-agnostic: only needs git, bash,
# node and sha256sum. CI wrappers call these commands and upload dist/*.
set -euo pipefail
cd "$(dirname "$0")/.."

RELEASE_FILES=(README.md breweries.csv breweries.json breweries.sql data/)
CHECK_FILES=(breweries.csv breweries.json breweries.sql data/)

fail() {
  echo "✋ $*" >&2
  exit 1
}

tag_date() {
  local tag="$1" date
  [[ "$tag" =~ ^v[0-9]{4}\.[0-9]{2}\.[0-9]{2}(\.[1-9][0-9]*)?$ ]] || return 1
  date="${tag:1:4}-${tag:6:2}-${tag:9:2}"
  node -e "const value = process.argv[1]; const date = new Date(value + 'T00:00:00Z'); if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) process.exit(1)" "$date" || return 1
  printf '%s\n' "$date"
}

validate_tag() {
  tag_date "$1" >/dev/null || fail "Invalid CalVer tag '$1'; expected vYYYY.MM.DD or vYYYY.MM.DD.N with N >= 1."
}

verify_tag() {
  local tag="$1" head="$2"
  validate_tag "$tag"
  [ "$(git cat-file -t "refs/tags/$tag" 2>/dev/null)" = "tag" ] || fail "Tag $tag must be annotated."
  [ "$(git rev-parse "${tag}^{}")" = "$head" ] || fail "Tag $tag does not point to HEAD $head."
  [ "$(git for-each-ref --format='%(contents:subject)' "refs/tags/$tag")" = "Release $tag" ] || fail "Tag $tag must have message 'Release $tag'."
}

generate() {
  local tag="$1" mode="$2"
  if [ -n "$tag" ]; then
    OBDB_RELEASE_DATE="$(tag_date "$tag")"
    export OBDB_RELEASE_DATE
  fi
  if [ "$mode" = "maintain" ]; then
    npm run workflow:maintain
  else
    npm run validate && npm run csv:combine && npm run csv:split && npm run generate:json && npm run generate:sql
  fi
}

check() {
  local tag="${1:-}"
  generate "$tag" check
  if [ -n "$(git status --porcelain -- "${CHECK_FILES[@]}")" ]; then
    git status --short -- "${CHECK_FILES[@]}" >&2
    git diff --stat -- "${CHECK_FILES[@]}" >&2
    fail "Release files are stale. Run 'npm run workflow:maintain', commit, and try again."
  fi
}

check_command() {
  if [ "$#" -eq 0 ]; then
    check
    return
  fi
  [ "$#" -eq 1 ] || fail "usage: release.sh check [tag]"
  verify_tag "$1" "$(git rev-parse HEAD)"
  check "$1"
}

preflight() {
  local command current_branch
  for command in git node npm sha256sum; do
    command -v "$command" >/dev/null || fail "Required command not found: $command"
  done
  origin_url="$(git remote get-url origin)" || fail "Remote 'origin' is not configured."
  default_branch="$(git symbolic-ref --quiet --short refs/remotes/origin/HEAD)" || fail "origin/HEAD is not configured."
  default_branch="${default_branch#origin/}"
  [ -n "$default_branch" ] && [ "$default_branch" != "origin/HEAD" ] || fail "Could not determine the default branch."
  current_branch="$(git branch --show-current)"
  [ "$current_branch" = "$default_branch" ] || fail "Not on default branch '$default_branch'."
  [ -z "$(git status --porcelain)" ] || fail "Working tree is not clean, including untracked files."
  git fetch --tags origin "$default_branch" || fail "Could not fetch origin/$default_branch and tags."
  original_head="$(git rev-parse HEAD)"
  [ "$original_head" = "$(git rev-parse "origin/$default_branch")" ] || fail "HEAD differs from origin/$default_branch; reconcile without force and try again."
}

load_remote_tags() {
  remote_tags="$(git ls-remote --tags --refs origin 'refs/tags/v*')" || fail "Could not read remote tags."
}

remote_tag_exists() {
  local wanted="refs/tags/$1" ref
  while read -r _ ref; do
    [ "$ref" = "$wanted" ] && return 0
  done <<< "$remote_tags"
  return 1
}

next_tag() {
  local base suffix=0 local_tag unpublished_tag=""
  load_remote_tags
  while read -r local_tag; do
    [ -n "$local_tag" ] || continue
    remote_tag_exists "$local_tag" && continue
    [ -z "$unpublished_tag" ] || fail "Multiple unpublished local release tags exist; inspect them before continuing."
    verify_tag "$local_tag" "$(git rev-parse HEAD)"
    unpublished_tag="$local_tag"
  done < <(git for-each-ref --format='%(refname:short)' 'refs/tags/v*')
  if [ -n "$unpublished_tag" ]; then
    release_tag="$unpublished_tag"
    resume_tag=1
    return
  fi

  base="v$(date -u +%Y.%m.%d)"
  validate_tag "$base"
  release_tag="$base"
  while remote_tag_exists "$release_tag"; do
    suffix=$((suffix + 1))
    release_tag="$base.$suffix"
  done
  validate_tag "$release_tag"
  resume_tag=0
}

ensure_local_tag() {
  local head="$1"
  if ! git show-ref --verify --quiet "refs/tags/$release_tag"; then
    git tag -a "$release_tag" -m "Release $release_tag" || fail "Could not create local tag $release_tag."
  fi
  verify_tag "$release_tag" "$head"
}

build() {
  local ref="$1" name
  git rev-parse -q --verify "$ref" >/dev/null || fail "Unknown ref '$ref'."
  if git show-ref --verify --quiet "refs/tags/$ref"; then
    name="$ref"
  elif name="$(git describe --tags --exact-match "$ref" 2>/dev/null)"; then :; else
    name="$(git rev-parse --short "$ref")"
    echo "ℹ️  $ref is not a tag; using commit sha $name in asset names."
  fi
  rm -rf dist && mkdir dist
  for f in breweries.csv breweries.json breweries.sql; do git show "$ref:$f" > "dist/$f"; done
  git archive --format=zip --prefix="openbrewerydb-$name/" -o "dist/openbrewerydb-$name.zip" \
    "$ref" breweries.csv breweries.json breweries.sql LICENSE
  git archive --format=zip --prefix="openbrewerydb-data-$name/" -o "dist/openbrewerydb-data-$name.zip" \
    "$ref" data LICENSE
  (cd dist && sha256sum -- * > SHA256SUMS)
  node --experimental-strip-types src/release-notes.ts "$ref" > release-notes.md
  echo "✅ Built dist/ and release-notes.md for $name"
}

build_and_verify() {
  build "$release_tag"
  (cd dist && sha256sum -c SHA256SUMS) || fail "Checksum verification failed; nothing was pushed."
}

publish() {
  local push_branch="$1" confirmation display_origin="$origin_url" remote_line remote_head remote_tag_object
  if [[ "$display_origin" =~ ^(https?://)[^/@]+@(.+)$ ]]; then
    display_origin="${BASH_REMATCH[1]}${BASH_REMATCH[2]}"
  fi
  printf '\nRelease candidate\n  Origin: %s\n  Branch: %s\n  Previous HEAD: %s\n  Release HEAD: %s\n  Tag: %s\n' \
    "$display_origin" "$default_branch" "$original_head" "$(git rev-parse HEAD)" "$release_tag"
  git log -1 --oneline HEAD
  git diff --stat "$original_head"..HEAD
  printf '  Assets:\n'
  printf '    %s\n' dist/*
  read -r -p "Type $release_tag to push the release: " confirmation || fail "Confirmation unavailable; nothing was pushed."
  [ "$confirmation" = "$release_tag" ] || fail "Confirmation did not match; nothing was pushed."

  git fetch --tags origin "$default_branch" || fail "Final fetch failed; nothing was pushed."
  [ "$(git rev-parse "origin/$default_branch")" = "$original_head" ] || fail "origin/$default_branch changed; nothing was pushed."
  load_remote_tags
  remote_tag_exists "$release_tag" && fail "Remote tag $release_tag now exists; nothing was pushed."

  if [ "$push_branch" = 1 ]; then
    git push --no-follow-tags origin "refs/heads/$default_branch:refs/heads/$default_branch" || fail "Branch push failed; tag push was not attempted."
  fi
  remote_line="$(git ls-remote origin "refs/heads/$default_branch")" || fail "Could not verify remote branch; tag push was not attempted."
  read -r remote_head _ <<< "$remote_line"
  [ "$remote_head" = "$(git rev-parse HEAD)" ] || fail "Remote branch does not match release HEAD; tag push was not attempted."

  git push --no-follow-tags origin "refs/tags/$release_tag:refs/tags/$release_tag" || fail "Tag push failed; rerun to resume $release_tag after reconciling remote state."
  remote_line="$(git ls-remote --tags --refs origin "refs/tags/$release_tag")" || fail "Tag pushed but remote verification failed."
  read -r remote_tag_object _ <<< "$remote_line"
  [ "$remote_tag_object" = "$(git rev-parse "$release_tag")" ] || fail "Remote tag object does not match local tag $release_tag."
  echo "✅ Pushed $release_tag on $default_branch"
}

tag() {
  local dry=0
  case "${1:-}" in
    "") ;;
    --dry-run) dry=1 ;;
    *) fail "Unknown tag option '${1:-}'; expected --dry-run or no option." ;;
  esac
  [ "$#" -le 1 ] || fail "usage: release.sh tag [--dry-run]"
  preflight
  next_tag
  check "$release_tag"
  if [ "$dry" = 1 ]; then
    echo "✅ Checks pass. Would create and push annotated tag $release_tag after confirmation."
    return
  fi
  ensure_local_tag "$(git rev-parse HEAD)"
  build_and_verify
  publish 0
}

release() {
  local created_commit=0
  [ "$#" -eq 0 ] || fail "usage: release.sh release"
  preflight
  next_tag
  if [ "$resume_tag" = 0 ]; then
    generate "$release_tag" maintain
    git add -- "${RELEASE_FILES[@]}"
    if ! git diff --cached --quiet; then
      git commit -m "chore: release $release_tag"
      created_commit=1
    fi
  fi
  [ -z "$(git status --porcelain)" ] || fail "Unexpected files remain after generation; committed changes, if any, were not pushed."
  check "$release_tag"
  ensure_local_tag "$(git rev-parse HEAD)"
  build_and_verify
  publish "$created_commit"
}

action="${1:-}"
[ "$#" -gt 0 ] && shift
case "$action" in
  check) check_command "$@" ;;
  tag) tag "$@" ;;
  release) release "$@" ;;
  build) [ "$#" -eq 1 ] || fail "usage: release.sh build <ref>"; build "$1" ;;
  *) fail "usage: release.sh {check [tag]|tag [--dry-run]|release|build <ref>}" ;;
esac
