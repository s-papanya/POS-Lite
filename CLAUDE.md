# POS-Lite

Thai, mobile-first store finance app (React + Express + PostgreSQL). Start with README.md; details are in docs/.

## Branches

- `main` is production and deploys on every push. Change it only through pull requests.
- Bigger or unfinished work: base on `develop`, pull request into `develop` (released later as `develop` → `main`).
- Small feature to ship now: base on `main`, pull request into `main`.
- Emergency patch: base on `hotfix`, then `hotfix` → `main`.
- Every long-lived branch stays in step with `main`; a workflow merges `main` into `develop` and `hotfix` after
  each push. Full workflow: docs/branching.md.

## Keep changes from conflicting

Each page, Settings card, API area, type area and feature doc has its own files. Follow the table in
docs/architecture.md ("Where to make a change"): add pages as `apps/frontend/src/pages/<name>/route.ts`,
Settings cards as `pages/settings/sections/NN-name.ts`, types in `types/<area>.ts`, docs in
`docs/features/<feature>.md`. Do not edit `App.tsx`, `AppLayout.tsx` or `SettingsPage.tsx` to register things.
Code conventions per layer: .agents/skills/pos-lite-structure/.

## Checking a change

`npm test` (needs PostgreSQL, see docs/development.md). To prove behaviour in the real app with an isolated
throwaway database, use the `verify-pos-lite` skill (.claude/skills/verify-pos-lite/).
