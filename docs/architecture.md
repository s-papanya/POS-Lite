# Architecture

## Technology Stack

| Area | Used |
| --- | --- |
| Frontend | React, TypeScript, Vite, React Router, Tailwind CSS v4 |
| Backend | Node.js, Express 5, TypeScript, `pg` (node-postgres, no ORM), Zod, cookie-parser |
| Database | PostgreSQL (Docker Compose for local development) |
| Monorepo | npm workspaces, concurrently |

Money is stored as `NUMERIC(12,2)`, sent over the API as decimal strings, and summed as integer satang, so no floating-point rounding is involved. Passwords are hashed with Node's built-in scrypt. Session tokens are stored only as SHA-256 hashes.

## Project Structure

```text
infra/
├── bootstrap/             # one-time: Terraform state bucket + GitHub OIDC deploy role
├── terraform/             # Lambda, S3, CloudFront, hourly scheduler (applied by .github/workflows/deploy.yml)
└── cloudfront/            # CloudFront Function (SPA routing)
deploy/                    # Docker Compose stack for a single server (Lightsail)
apps/
├── backend/
│   ├── database/
│   │   ├── migrations/      # versioned SQL, applied once each in filename order
│   │   └── seeds/           # idempotent seed data (default categories)
│   └── src/
│       ├── configs/         # env and PostgreSQL pool
│       ├── routes/          # endpoint wiring (routes/index.ts mounts everything under /api)
│       ├── controllers/     # parse/validate HTTP input, send responses
│       ├── services/        # business rules (auth, profit calculation, ...)
│       ├── repositories/    # parameterized SQL
│       ├── schemas/         # Zod request schemas
│       ├── middlewares/     # auth, login rate limit, error handler
│       ├── helpers/         # money, password hashing, HTTP errors
│       ├── scripts/         # migrate.ts, create-user.ts
│       ├── app.ts           # Express setup
│       └── index.ts         # server startup
└── frontend/src/
    ├── app/                 # page registry: finds every pages/*/route.ts (pageRoute.ts, pages.ts)
    ├── components/          # shared UI pieces (ui.tsx: Card, Button, Stepper, ...; LinkCard)
    ├── features/            # auth, stores, categories, transactions, quickEntry, reports, settings
    ├── hooks/useApi.ts      # data loading hook
    ├── layouts/AppLayout.tsx# header with store selector + bottom navigation (tabs come from the registry)
    ├── pages/<name>/        # one folder per page: <Name>Page.tsx + route.ts (path, optional nav tab)
    │   └── settings/sections/  # one file per Settings card: NN-name.ts (NN = order)
    ├── services/api.ts      # fetch wrapper
    ├── types/               # API response types, one file per area (api.ts re-exports them)
    └── utils/format.ts      # money and Thai date formatting
```

Backend dependency direction: routes → controllers → services → repositories.

## Where to make a change (so parallel work does not conflict)

The code is split so that each page, Settings card, API area and feature doc lives in its own files.
Two branches that work on different features should touch different files and merge without conflicts.
Stay inside the folders of the feature you are changing, and use these extension points instead of
editing shared lists:

| To add or change… | Touch only | Not |
| --- | --- | --- |
| A page | a new folder `apps/frontend/src/pages/<name>/` with `<Name>Page.tsx` and `route.ts` (`path`, `Component`) | `App.tsx` (pages are found automatically) |
| A bottom-nav tab | `nav: { label, icon, order }` in that page's `route.ts` (orders are 10, 20, …; pick a free gap) | `layouts/AppLayout.tsx` |
| A Settings card | a new file `pages/settings/sections/NN-name.ts` exporting `{ Component, adminOnly? }` | `SettingsPage.tsx` or other sections |
| What a page shows | files in that page's folder, or its feature folder `features/<feature>/` | other pages |
| API response types | `types/<area>.ts`; a new area is a new file plus one `export *` line in `types/api.ts` | other areas' files |
| Categories in any component | `useCategories()` (one shared copy, reload updates everyone) | passing categories through props across sections |
| A backend endpoint | the area's `routes/`, `controllers/`, `services/`, `repositories/`, `schemas/` files (`<area>.*.ts`) | other areas |
| A new backend area | those five new files plus one `apiRoutes.use(...)` line in `routes/index.ts` | — (this list is short and explicit on purpose: the Lambda bundle cannot discover files at runtime) |
| The database | a new migration `database/migrations/NNN_<name>.sql` (next free number) | an applied migration |
| Documentation | `docs/features/<feature>.md` (behaviour + its endpoints); a new feature adds one line to the README list | the rest of README |

Shared files (`components/ui.tsx`, `utils/format.ts`, `services/api.ts`, `hooks/`, backend `helpers/`,
`middlewares/`, `app.ts`) are used by everything: change them only when the change is needed by more than
one feature, and keep it in a separate small commit or PR so it can be merged first.

`package-lock.json` changes whenever dependencies change. If it conflicts, take either side, run
`npm install`, and commit the regenerated file. Never hand-edit it.

Backend dependency direction: routes → controllers → services → repositories.
