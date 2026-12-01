# Branches and releases

## Environments

| Environment | Where | Database | Deploys |
| --- | --- | --- | --- |
| **DEV** | your own computer (`localhost`) | Postgres in Docker Compose | never; run `docker compose up -d` and `npm run dev` (see [development.md](development.md)) |
| **PROD** | AWS (the live app) | Neon | when `main` changes |

Nothing is deployed from `develop` or `hotfix`.

## Long-lived branches

| Branch | What it is | How changes get in |
| --- | --- | --- |
| `main` | Production. **Every push deploys to AWS** (`.github/workflows/deploy.yml`). | Pull requests only: a release from `develop`, a small feature, or an emergency fix from `hotfix`. Never commit here directly. |
| `develop` | Bigger or unfinished work that should not go live yet. | Pull requests from `feature/<what>` branches. |
| `hotfix` | Emergency patches that must go live now. | Commits or pull requests from `fix/<what>` branches. |

There is no long-lived `feat` branch: a small feature is a short-lived branch from `main` straight back into `main`.

## The sync rule

**Every long-lived branch stays in step with `main`.** After every push to `main`, the
`Sync branches with main` workflow (`.github/workflows/sync-branches.yml`) merges `main` into `develop`
and `hotfix` automatically. If a merge conflicts it pushes nothing, opens a pull request `main` → `<branch>`
and fails the run (GitHub emails you); resolve it by merging `main` into that branch locally, fixing the
conflicts, and pushing. It can also be run by hand from the Actions tab.

Short-lived branches follow the same rule by hand: merge their base branch into them before opening the
pull request, so conflicts show up early and small.

## Work branches

Short-lived, named by what they do, lowercase with hyphens: `feature/<what>` (e.g.
`feature/recipe-costing`) and `fix/<what>` (e.g. `fix/report-rounding`). Delete them after merging.
Claude Code cloud sessions name their own branches `claude/<random>`; treat those as work branches and
point their pull requests at the right base as below.

## Bigger work (not live yet)

1. `git switch develop && git pull && git switch -c feature/<what>`
2. Commit, push, open a pull request **into `develop`**. CI runs the tests. Merge.
3. **Release** when ready: open a pull request **`develop` → `main`** and merge it. The deploy starts, and the
   sync workflow brings `hotfix` up to date.

## Small feature to ship now

1. `git switch main && git pull && git switch -c feature/<what>`
2. Commit, push, open a pull request **into `main`**. Merge when CI passes. The deploy starts; the sync
   workflow merges it into `develop` and `hotfix`.

Only for changes that stand alone. If it needs something that is only in `develop`, it goes through `develop`.

## Emergency patch

1. `git switch hotfix && git pull` (it equals `main` plus any patch in progress), then commit, or branch
   `fix/<what>` and open a pull request into `hotfix`.
2. Open a pull request **`hotfix` → `main`** and merge right away. The deploy starts; the sync workflow merges
   it into `develop`.

## Protect the long-lived branches

**Never delete `main`, `develop` or `hotfix`.** Work branches can be deleted once merged. To make this safe
and automatic:

1. Settings → Rules → Rulesets → **New branch ruleset**, target `main`, `develop` and `hotfix`, and turn on
   **Restrict deletions** and **Block force pushes**.
2. Only then turn on Settings → General → **Automatically delete head branches**. Without step 1, merging a
   `develop` → `main` (or `hotfix` → `main`) pull request would delete `develop` (or `hotfix`), because it is
   that pull request's head branch.

## Avoiding conflicts

Keep each branch to one feature and touch only that feature's files; [architecture.md](architecture.md)
lists where each kind of change goes.
