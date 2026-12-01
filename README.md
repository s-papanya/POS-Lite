# POS-Lite — Store Finance Manager

POS-Lite is a mobile-first web application for manually recording income and costs across multiple stores and seeing the profit or loss for each day. It is not a Point-of-Sale checkout system. The interface is in Thai.

## Features

- **Login and roles**: username and password. The session is kept in an httpOnly cookie for 30 days and renewed while in use. There is no sign-up page.
  - **Admin**: everything, including managing stores, fixed costs, categories, and user accounts (Settings → ผู้ใช้).
  - **Member**: records, edits, and deletes entries, views Today, History, and Reports, and can change their own password.
  - The first admin is created from the command line; after that, admins create accounts in the app.
- **Multiple stores**: add, rename, close, and reopen stores. A header selector switches between one store and **all stores combined**, and the choice is remembered on the device.
- **Recording**: quick entry of income (e.g. the day's sales total) and expenses or costs (ingredients, gas, and so on), with date, category, amount, and note. Entries can be edited and deleted.
- **Fixed costs**: recurring costs, active between a start date and an optional end date. Each day automatically carries its share:
  - **Per day** (e.g. staff wages): by default only on *open days*, meaning days when that store has at least one income entry. Days with no income count as days off.
  - **Per month**: divided by the number of days in that month, and counted every day.
  - **% of sales** (e.g. rent as a 10% commission): that percentage of the store's income for the day, so nothing is charged on days without sales.
- **Today**: profit or loss, income, and total cost (recorded expenses plus the day's share of fixed costs) for any day, with that day's entries.
- **History**: entries for a month, grouped by day.
- **Reports**: monthly totals, a cost **pie chart** by category, profit or loss for each day, and costs by category.
- **Business analysis** (Reports): KPIs (net margin, average daily sales, break-even sales per day, average spend per bill) and rule-based advice built on marketing and management principles: break-even (CVP), food-cost % vs. price (4P Price), Pareto 80/20 of costs, operating leverage, trend vs. the same days of the previous month, best/slowest weekday (4P Promotion), upsell/cross-sell, sales-channel mix (4P Place) and supplier concentration (Five Forces). Recorded expenses are treated as variable costs; per-day and per-month fixed costs as fixed.
- **Detailed entries** (optional, under "รายละเอียดเพิ่มเติม"): expenses take quantity, unit, unit price (fills in the amount) and supplier; income takes sales channel and number of bills/customers; both take payment method.
- **Activity log** (admin, Settings → บันทึกกิจกรรม): every create, update and delete of entries, fixed costs, stores, categories and users, with who, when, and the before → after values. Each entry also shows who recorded it and when, and who last edited it. Passwords are never logged.
- **Categories and subcategories**: default income and expense categories, which can be extended or hidden, plus one level of subcategories (e.g. วัตถุดิบ › หมู, ผัก). An entry may use a main category or one of its subcategories. Reports show each main category with a breakdown by subcategory.

Planned next: recording sales per product. The `transactions` table already holds daily income totals; per-product sales can be added as new tables that roll up into it, without changing reports.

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
├── terraform/             # Lambda, S3, CloudFront (applied by .github/workflows/deploy.yml)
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
    ├── components/ui.tsx    # shared UI pieces (Card, Button, Stepper, ...)
    ├── features/            # auth, stores, categories, transactions, reports, settings
    ├── hooks/useApi.ts      # data loading hook
    ├── layouts/AppLayout.tsx# header with store selector + bottom navigation
    ├── pages/               # Today, Record, EditTransaction, History, Reports, Settings
    ├── services/api.ts      # fetch wrapper
    ├── types/api.ts         # API response types
    └── utils/format.ts      # money and Thai date formatting
```

Backend dependency direction: routes → controllers → services → repositories.

## API

All endpoints are under `/api`. Everything except `/health` and `/auth/login` requires the session cookie.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Health check |
| POST | `/auth/login` · `/auth/logout` | Start or end a session |
| GET | `/auth/me` | Current user (including `role`) |
| POST | `/auth/password` | Change your own password (signs out your other sessions) |
| GET, POST · PATCH `/:id` | `/users` | **Admin.** List, create, and update users (displayName, role, isActive, password) |
| GET, POST · PATCH `/:id` | `/stores` | List (`?includeInactive=true`), create, update (name, note, isActive) |
| GET, POST · PATCH `/:id` | `/categories` | List, create, update (name, isActive) |
| GET, POST · GET, PUT, DELETE `/:id` | `/transactions` | List (`?from&to[&storeId]`), create, read, update, delete |
| GET, POST · PUT, DELETE `/:id` | `/fixed-costs` | List (`?storeId`), create, update, delete |
| GET | `/transactions/suggestions` | Recently used suppliers, units and channels |
| GET | `/audit-logs?from&to[&userId&entity&entityId&storeId&limit]` | **Admin.** Activity log, newest first (dates in Thailand time) |
| GET | `/reports/daily?from&to[&storeId]` | Income, expense, fixed cost, total cost, and profit for each day, plus totals |
| GET | `/reports/by-category?from&to[&storeId]` | Totals by category (recorded entries plus fixed costs) |

Write operations on stores, categories, and fixed costs, and every `/users` endpoint, require an admin (other users get 403). Categories accept `parentId` to create a subcategory. Fixed costs take `period` = `daily` (`amount`, `openDaysOnly`), `monthly` (`amount`), or `percent_of_sales` (`rate`). Omitting `storeId` combines all stores. Dates use `YYYY-MM-DD`. A date range may cover at most 400 days.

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

### Environment variables (`apps/backend/.env`)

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

## Environments and releases

| Environment | Branch | Deploys when | Database | Who uses it |
| --- | --- | --- | --- | --- |
| **DEV** | `develop` | a pull request is merged into `develop` | its own Neon project with test data | you, to try new features |
| **PROD** | `main` | `develop` is merged into `main` | the real data | the stores (Mom) |

- Work goes into a feature branch, then a pull request into **`develop`**. CI runs the tests on the pull request. After merge, the Deploy workflow deploys to **DEV**, which has its own URL, database and AWS resources (`pos-lite-dev-*`). The live app does not change.
- **To release**, open a pull request from `develop` to `main` and merge it once you are ready for users to see the changes. Deploy then updates **PROD**.
- Both environments use the same workflow (`.github/workflows/deploy.yml`): tests, then migrations, then Terraform. GitHub shows each environment's deployments and URL under the repository's **Environments**.
- If a fix is urgent, it can go straight to `main`. Afterwards, merge `main` back into `develop` so the two stay in step.

### Setting up DEV (once)

1. **Database.** In [Neon](https://neon.com), create a **new project** (e.g. `pos-lite-dev`, region Singapore) so DEV never touches real data. Copy its pooled connection string.
2. **SSM.** In CloudShell:
   ```sh
   aws ssm put-parameter --name /pos-lite/dev/database-url --type SecureString --value '<DEV pooled URL>'
   ```
3. **Deploy role.** In CloudShell, pull the latest code and re-apply `infra/bootstrap` with the same command as before (see *One-time setup* below). The plan should show **1 to change**: the deploy role now also trusts the `dev` and `prod` environments and may manage `pos-lite-dev-*` resources.
4. **First deploy.** Merge a pull request into `develop`, or run **Deploy** from the Actions tab on `develop`. The DEV URL appears in the run summary and under Environments.
5. **Admin account for DEV:**
   ```sh
   DATABASE_URL='<DEV pooled URL>' npm run user:create -- --admin <username> <display name>
   ```

## Tests

`npm test` runs Vitest in both workspaces. CI runs it for every pull request, and the deploy workflow runs it before anything reaches AWS.

- **Backend** (`apps/backend/test/`) tests against a real PostgreSQL database, because the profit and fixed-cost rules live in SQL. It covers:
  - daily, open-days-only, monthly and %-of-sales costs, and start/end dates
  - category, monthly and per-store totals
  - login, sessions, roles, validation and the activity log
  - the Lambda handler
- **Frontend** (`apps/frontend/src/**/*.test.ts`) tests date helpers, the previous-month comparison and the business analysis.

The backend tests use `TEST_DATABASE_URL`, which defaults to a `pos_lite_test` database on the Docker Compose Postgres. They create the database if needed and **wipe and re-migrate it on every run**. As a safeguard, they refuse to run against any database whose name does not end in `_test`. With `docker compose up -d` running, `npm test` works as is.

## Mobile app (PWA)

The web app can be installed on a phone's home screen and then opens full screen like a normal app. There is an "ติดตั้งแอป" card in Settings; on iPhone, use Safari's Share → "เพิ่มไปยังหน้าจอโฮม".

- `public/manifest.webmanifest` holds the app name, colors, shortcuts and icons.
- The icons in `public/icons/` are rendered from `apps/frontend/icons/*.svg`.
- `public/sw.js` is a small hand-written service worker, registered in production builds only. It caches the app files (HTML, JS, CSS, icons) so the app opens quickly, and shows a "no internet" screen when offline.
- **It never caches `/api` responses**, so every number on screen comes live from the server.
- After a deploy, the next page load picks up the new version automatically.

## Deploy (Serverless on AWS, recommended)

This option costs almost nothing for light use (a few requests a day) because nothing runs while the app is idle:

- **CloudFront** serves the web app from a private **S3** bucket and forwards `/api/*` to a **Lambda** function URL. Pages and API share one HTTPS address (`https://xxxx.cloudfront.net`).
- **Lambda** runs the same Express app (`apps/backend/src/lambda.ts`). It reads the database URL from **SSM Parameter Store** at cold start, so the secret never appears in Terraform state.
- **Neon** provides the PostgreSQL database. Its free plan includes 1 GB, and the database sleeps when unused.
- **Terraform** (`infra/`) describes the AWS resources. **GitHub Actions** deploys on every push to `main` through OIDC, so no AWS keys are stored in GitHub.

Expected cost: about $0–1/month. Lambda, CloudFront and SSM standard parameters stay within their free tiers at this volume, and S3 costs cents. The first request after a quiet period takes about 1–3 s while Lambda and Neon wake up. Login rate limiting is kept in memory per Lambda instance, so it is looser than on a single server.

### One-time setup

1. **Database.** Create a project at [neon.com](https://neon.com) in the AWS Singapore region. Copy the **pooled** connection string (Connect → Connection pooling on). It looks like `postgresql://…@ep-…-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`.
2. **Store the URL in SSM** (AWS CLI, logged in as an admin of your AWS account):
   ```sh
   aws ssm put-parameter --region ap-southeast-1 --name /pos-lite/database-url --type SecureString --value '<neon pooled URL>'
   ```
3. **Bootstrap** the state bucket and the GitHub deploy role, once and from your own machine. This stack keeps its small state locally in `infra/bootstrap`, so don't lose that folder's `terraform.tfstate`.
   ```sh
   cd infra/bootstrap
   terraform init
   terraform apply -var='github_repository=s-papanya/POS-Lite' -var='github_owner_id=123821204' -var='github_repository_id=1450261415'
   ```
   The repository name must match GitHub's spelling exactly. GitHub's OIDC token identifies the repository by name *and* numeric IDs (`repo:s-papanya@123821204/POS-Lite@1450261415:ref:refs/heads/main`), so pass both IDs; `gh api repos/<owner>/<repo> --jq '{owner_id: .owner.id, repo_id: .id}'` prints them. If your AWS account already has a GitHub OIDC provider, add `-var='create_github_oidc_provider=false'`.
4. **GitHub variables.** In the repository, go to Settings → Secrets and variables → Actions → **Variables** and add `AWS_DEPLOY_ROLE_ARN`, `TF_STATE_BUCKET` and `AWS_REGION` with the values printed by step 3. These are not secrets.
5. **Deploy.** Merge to `main`, or run the **Deploy** workflow manually. The workflow builds, checks, runs database migrations, and runs `terraform apply`. The site URL appears in the run summary. The first deploy takes about 5–10 minutes while CloudFront is created.
6. **First admin.** From your machine, run:
   ```sh
   DATABASE_URL='<neon pooled URL>' npm run user:create -- --admin <username> <display name>
   ```
   Then log in and add Mom in Settings → ผู้ใช้.

To deploy manually instead of through GitHub Actions, run `npm ci && npm run build && npm run build:lambda -w apps/backend`, then `DATABASE_URL=… npm run db:migrate`, then in `infra/terraform`: `terraform init -backend-config="bucket=<TF_STATE_BUCKET>" -backend-config="region=ap-southeast-1"` and `terraform apply`.

### Backups

`.github/workflows/backup.yml` runs every Monday at 03:17 Thailand time (and on demand from the Actions tab). It dumps the production database with `pg_dump`, checks that the dump can be read, and uploads it to `s3://<BACKUP_BUCKET>/weekly/pos-lite-YYYY-MM-DD.dump`. Dumps are kept for one year. The CI role can only add backups; it cannot read or delete them. GitHub emails you if a run fails.

**Setup (once).** Re-apply `infra/bootstrap` with the same command as before. It adds the backup bucket and a `backup_bucket` output. Add that value as the repository variable `BACKUP_BUCKET`, then run the **Backup** workflow once from the Actions tab to check it.

**Restore.** This replaces the current data in the target database. First try it on a new Neon branch (Neon Console → Branches → Create branch), use that branch's connection string, and only restore into the main branch once it looks right. In CloudShell, with Docker available there:
```sh
aws s3 ls s3://<BACKUP_BUCKET>/weekly/
aws s3 cp s3://<BACKUP_BUCKET>/weekly/pos-lite-YYYY-MM-DD.dump .
docker run --rm -v "$PWD:/in" postgres:18 pg_restore --clean --if-exists --no-owner --no-acl -d '<connection string>' /in/pos-lite-YYYY-MM-DD.dump
```

## Deploy (AWS Lightsail)

The `deploy/` folder runs everything on one small server with Docker Compose:

- **Caddy**: HTTPS with automatic certificates.
- **App**: the API server, which also serves the built web app.
- **PostgreSQL 17**.
- **Daily backups**: a `pg_dump` into `deploy/backups/`, keeping 14 days.

A Lightsail Linux instance with 1 GB RAM (about $7/month, including a static IPv4 address and 40 GB SSD) is enough. Check current prices on the [Lightsail pricing page](https://aws.amazon.com/lightsail/pricing/).

1. **Create the instance.** In Lightsail, create an instance with **Linux/Unix → OS Only → Ubuntu 24.04** and the 1 GB plan, then attach a **static IP**. Under **Networking → IPv4 firewall**, allow **HTTPS (443)** in addition to SSH (22) and HTTP (80).
2. **Domain (optional).** Point an A record at the static IP. Without a domain, the site uses `<ip-with-dashes>.sslip.io`, which also gets HTTPS.
3. **Install and start.** On the server (browser SSH works), run:
   ```sh
   git clone <your repository URL> pos-lite && cd pos-lite
   sudo DOMAIN=pos.example.com bash deploy/setup.sh    # omit DOMAIN=... to use sslip.io
   ```
   The script adds swap, installs Docker, creates `deploy/.env` with a random database password, and starts the stack. Migrations run automatically on every start. For a private repository, clone with a GitHub [deploy key](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys) or a fine-grained token with read access.
4. **Create the admin account.** Then log in and add other users in Settings → ผู้ใช้.
   ```sh
   sudo docker compose -f deploy/docker-compose.yml exec app node dist/scripts/create-user.js --admin <username> <display name>
   ```

**Update to the latest code:** `sudo bash deploy/update.sh`

**Backups:** the backup files live in `deploy/backups/` on the same server. For protection against losing the whole server, also enable **automatic snapshots** for the instance in Lightsail, or copy the files elsewhere now and then. To restore a dump, which **replaces all current data**:
```sh
C="sudo docker compose -f deploy/docker-compose.yml"
$C stop app
$C exec -T db psql -U pos_lite -d pos_lite -c 'DROP SCHEMA public CASCADE; CREATE SCHEMA public;'
gunzip -c deploy/backups/pos_lite-YYYY-MM-DD.sql.gz | $C exec -T db psql -U pos_lite -d pos_lite
$C start app
```

**Logs:** `sudo docker compose -f deploy/docker-compose.yml logs -f app`

Keep `deploy/.env` private. It holds the database password and is ignored by Git.
