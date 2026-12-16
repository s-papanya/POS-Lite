# Development

## Getting Started

Prerequisites: Node.js 22.12 or later (or 24), npm, and Docker (or any PostgreSQL 14+).

```sh
npm install
docker compose up -d                 # starts PostgreSQL (user/password/db: pos_lite)
cp apps/backend/.env.example apps/backend/.env
npm run db:migrate                   # creates the tables and default categories
npm run user:create -- --admin me ชื่อคุณ   # creates the first admin (asks for a password)
npm run dev
```

Open <http://localhost:5173>. Vite proxies `/api` to the backend on port 3001, so the browser sees a single origin and the session cookie works.

Log in as the admin and add other accounts (e.g. for Mom) in Settings → ผู้ใช้. `npm run user:create -- [--admin] <username> [display name]` also resets an existing user's password and role, reactivates the account, and signs it out everywhere. This is useful if the admin forgets their password. Usernames are case-insensitive.

## Environment variables (`apps/backend/.env`)

| Name | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3001` | API port (the Vite proxy expects 3001) |
| `DATABASE_URL` | `postgres://pos_lite:pos_lite@localhost:5432/pos_lite` | PostgreSQL connection |
| `CORS_ORIGIN` | `http://localhost:5173` | Allowed browser origin when the frontend is not on the same origin |
| `NODE_ENV` | — | Set to `production` to mark the session cookie `Secure` (requires HTTPS) |
| `FRONTEND_DIST` | — | Path to the built frontend (`apps/frontend/dist`). When set, the API server also serves the web app on the same port. |
| `TRUST_PROXY` | `loopback` | Express "trust proxy" setting; `1` when running behind one reverse proxy (as in the Docker setup) |
| `PG_POOL_MAX` | `10` | Max database connections per process (2 on Lambda) |
| `ORIGIN_SECRET` | — | If set, `/api` requests must send it in `X-Origin-Verify` (CloudFront adds it on AWS) |
| `MEDIA_BUCKET` | — | S3 bucket for uploaded photos (set by Terraform on AWS). Unset: files are kept in `MEDIA_DIR` |
| `MEDIA_DIR` | `uploads` | Folder for uploaded files when there is no bucket (relative to the backend's working directory) |
| `CLIENT_IP_HEADER` | — | Header holding the real client IP from a trusted CDN (`cloudfront-viewer-address` on AWS) |
| `DATABASE_URL_SSM_PARAM` | — | Lambda only: SSM parameter to read `DATABASE_URL` from at cold start |

The Docker credentials above are for local development only. Use a real password in any deployed database. Do not commit `.env` files.

## Commands

Run from the repository root.

| Command | Description |
| --- | --- |
| `npm run dev` | Run frontend and backend together |
| `npm run db:migrate` | Apply new SQL migrations and run seeds |
| `npm run user:create -- [--admin] <username> [name]` | Create a user, or reset a user's password and role |
| `npm run build` | Build both workspaces |
| `npm run lint -w apps/frontend` | Lint the frontend |
| `npm run typecheck -w apps/backend` | Type-check the backend (including tests) |
| `npm test` | Run all automated tests (needs PostgreSQL, see below) |
| `npm run start -w apps/backend` | Run the compiled backend (`dist/index.js`) |

To change the schema, add a new file such as `apps/backend/database/migrations/002_<name>.sql`. Never edit a migration that has already been applied.

## Tests

`npm test` runs Vitest in both workspaces. CI runs it for every pull request, and the deploy workflow runs it before anything reaches AWS.

- **Backend** (`apps/backend/test/`) tests against a real PostgreSQL database, because the profit and fixed-cost rules live in SQL. It covers:
  - daily, open-days-only, monthly and %-of-sales costs, and start/end dates
  - category, monthly and per-store totals
  - the break-even inputs (sales window, fixed-cost rules in force, planned opening days)
  - login, sessions, roles, validation and the activity log
  - the Lambda handler
- **Frontend** (`apps/frontend/src/**/*.test.ts`) tests date helpers, the previous-month comparison, the business analysis, and the break-even and what-if math.

The backend tests use `TEST_DATABASE_URL`, which defaults to a `pos_lite_test` database on the Docker Compose Postgres. They create the database if needed and **wipe and re-migrate it on every run**. As a safeguard, they refuse to run against any database whose name does not end in `_test`. With `docker compose up -d` running, `npm test` works as is.

To check a change in the real app (browser, isolated throwaway database), use the `verify-pos-lite` skill in `.claude/skills/verify-pos-lite/`.
