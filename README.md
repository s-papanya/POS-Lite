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
