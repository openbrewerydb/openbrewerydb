# Open Brewery DB releases

Release assets, publishing procedures, and tooling checks for Open Brewery DB maintainers.

## Published releases

Versioned snapshots are published as [GitHub Releases](https://github.com/openbrewerydb/openbrewerydb/releases). The version is a [CalVer](https://calver.org/) tag: `vYYYY.MM.DD` is the UTC date the release was tagged, and a same-day re-release appends a counter such as `vYYYY.MM.DD.1`.

Each release contains:

- `breweries.csv` / `breweries.json` / `breweries.sql` — the full dataset, one file per format
- `openbrewerydb-vX.zip` — all three formats plus the license
- `openbrewerydb-data-vX.zip` — the `data/` directory: one CSV per country/region, plus the license
- `SHA256SUMS` — checksums of all of the above

The newest files are always available at stable URLs like `https://github.com/openbrewerydb/openbrewerydb/releases/latest/download/breweries.csv`.

To verify a download, put `SHA256SUMS` in the same directory as the files and run:

```sh
sha256sum -c SHA256SUMS
```

## Publishing a release

A maintainer publishes after reviewing the merged data and any manual edits:

1. Merge PRs. Community members submit new breweries or updates via pull requests; changes are validated, personally verified by the pull request author through the human-verification contract, and reviewed by a maintainer.
2. On a clean, synchronized default branch, run `npm run workflow:release`.
3. The command refuses unexpected local or remote state, generates and rechecks every release file, creates a `chore: release <tag>` commit only when needed, and verifies the tagged assets and checksums locally.
4. Review the origin, branch, commits, assets, and exact tag, then type the full tag to confirm. The command rechecks the remote before pushing the default branch, if it changed, and the annotated tag without force.
5. Watch the Actions run, then check the Release page for the assets and notes.
6. (Manual for now) Update the API with the new data.

If generation produces no changes, the command creates no empty commit and tags the current HEAD. The base tag is `vYYYY.MM.DD`; existing same-day tags advance automatically to `.1`, `.2`, and so on. Ordinary non-release maintenance commits retain the `chore: maintain` convention.

Optional local inspection:

- `npm run release:tag -- --dry-run` checks an already maintained and committed HEAD and prints the next tag without creating a commit or tag or pushing anything.
- `npm run release:build -- HEAD` builds `dist/` and `release-notes.md` locally without publishing.

## Safety and recovery

- Never move, delete, or re-tag a published release. A correction uses a new commit and the next same-day suffix. Tags must be annotated and point to the checked HEAD; do not create release tags from the web UI.
- Generation, validation, commit, build, checksum, confirmation, and final remote checks all happen before a tag push. Unknown options, dirty trees, wrong branches, diverged refs, invalid tags, and unexpected files fail closed.
- A failed default-branch push never attempts the tag push. Reconcile the remote manually; the command never auto-resets, auto-rebases, or deletes local recovery state.
- If the branch pushed but the tag push failed, rerunning the command resumes the identical local tag after validating its message and target. It does not skip to the next suffix merely because that local tag exists.
- After a successful tag push, do not move the tag if Actions fails. Rerun transient infrastructure failures; use a new `.N` release for corrected content. Recover a partially created GitHub Release from the same tag and commit without automatically overwriting its assets.

## Release tooling regression checks

`src/release.check.sh` is the isolated regression test suite for `src/release.sh`. Run it with:

```sh
npm run check:release
```

Run this suite after changing `release.sh` or related release tooling and before relying on those changes. It is not required for routine dataset maintenance or normal releases and does not run as part of `workflow:release`.

The suite uses disposable repositories with a local bare `origin`. All test commits, tags, and pushes stay inside those temporary repositories; it never uses the project's real refs, real remote, GitHub Releases, or API.

Do not confuse the two release checks:

- `npm run release:check` regenerates and compares the current release files. Publishing and CI use this to reject stale artifacts.
- `npm run check:release` tests `release.sh` itself for regressions. Run it only when the release tooling changes.
