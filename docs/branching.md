# Branches and releases

| Branch | What it is | Who writes to it |
| --- | --- | --- |
| `main` | Production. **Every push deploys to AWS** (`.github/workflows/deploy.yml`). | Only merges from `feat` (a release) or `hotfix` (an urgent fix). Never commit here directly. |
| `feat` | New work that is not live yet. Features collect here until you release. | Pull requests from work branches. |
| `hotfix` | Urgent fixes that must go live now. Kept equal to `main` between fixes. | Pull requests from fix branches, or small commits directly. |

Work branches are short-lived and named by what they do, in lowercase with hyphens:
`feature/<what>` (e.g. `feature/sales-per-product`) for features and `fix/<what>` (e.g. `fix/report-rounding`)
for fixes. Delete them after merging. (Not `feat/...`: Git cannot have a branch `feat` and branches under
`feat/` at the same time.) Claude Code cloud sessions name their own branches `claude/<random>`;
treat those as work branches and point their pull requests at `feat` or `hotfix` as below.

## New feature (not urgent)

1. Branch from `feat`: `git switch feat && git pull && git switch -c feature/<what>`.
2. Commit, push, open a pull request **into `feat`**. CI runs the tests.
3. Merge. Nothing is deployed yet.

## Release (put everything in `feat` live)

1. Open a pull request **`feat` → `main`** and merge it. The deploy starts.
2. Bring `hotfix` up to date: merge `main` into `hotfix` (pull request `main` → `hotfix`, or `git switch hotfix && git merge --ff-only origin/main && git push`).

## Urgent fix (must be live now)

1. Branch from `hotfix` (which equals `main`): `git switch hotfix && git pull && git switch -c fix/<what>`.
2. Commit, push, open a pull request **into `hotfix`**, merge.
3. Open a pull request **`hotfix` → `main`** and merge. The deploy starts.
4. Merge `main` into `feat` (pull request `main` → `feat`) so the fix is not lost or undone by the next release.

## Avoiding conflicts

Keep each branch to one feature and touch only that feature's files; [architecture.md](architecture.md)
lists where each kind of change goes. Merge `feat` into your work branch now and then (or before opening
the pull request) so conflicts show up early and small.
