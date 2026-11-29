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
- **Reports**: monthly totals, profit or loss for each day, and costs by category.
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
| `npm run typecheck -w apps/backend` | Type-check the backend |
| `npm run start -w apps/backend` | Run the compiled backend (`dist/index.js`) |

To change the schema, add a new file such as `apps/backend/database/migrations/002_<name>.sql`. Never edit a migration that has already been applied.

There is no automated test suite yet.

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
