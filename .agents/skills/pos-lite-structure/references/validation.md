# Validation and Completion

- Update affected imports, callers, and meaningful tests when behavior changes. Do not create folders or placeholders solely to complete the architecture.
- Update docs when this task changes them: the feature's `docs/features/<feature>.md`, `docs/architecture.md` for structure, and the README feature list only when adding or removing a feature. Keep planned work distinct from implemented work.
- Run relevant existing scripts from the root: `npm run build`, `npm run lint -w apps/frontend`, and `npm run typecheck -w apps/backend`. Check package scripts first in case they change. Report skipped or failing checks; never claim unrun tests passed.
