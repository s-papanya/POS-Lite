# POS-Lite

Thai, mobile-first store finance app (React + Express + PostgreSQL). Start with README.md; details are in docs/.

## Branches

- `main` is production and deploys on every push: never commit or open feature pull requests against it.
- New work: base on `feat` and open the pull request into `feat`.
- Urgent fix that must go live now: base on `hotfix` and open the pull request into `hotfix`; then
  `hotfix` → `main`, then `main` → `feat`. Full workflow: docs/branching.md.

## Keep changes from conflicting

Each page, Settings card, API area, type area and feature doc has its own files. Follow the table in
docs/architecture.md ("Where to make a change"): add pages as `apps/frontend/src/pages/<name>/route.ts`,
Settings cards as `pages/settings/sections/NN-name.ts`, types in `types/<area>.ts`, docs in
`docs/features/<feature>.md`. Do not edit `App.tsx`, `AppLayout.tsx` or `SettingsPage.tsx` to register things.
Code conventions per layer: .agents/skills/pos-lite-structure/.

## Checking a change

`npm test` (needs PostgreSQL, see docs/development.md). To prove behaviour in the real app with an isolated
throwaway database, use the `verify-pos-lite` skill (.claude/skills/verify-pos-lite/).
