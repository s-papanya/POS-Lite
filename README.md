# POS-Lite — Store Finance Manager

POS-Lite is a mobile-first web application for manually recording income and costs across multiple stores and seeing the profit or loss for each day. It is not a Point-of-Sale checkout system. The interface is in Thai.

## Features

One file per feature in [docs/features/](docs/features/) (behaviour and its API endpoints). Adding a feature
means adding a file there and one line here.

- [Login and roles](docs/features/login-and-roles.md): admin and member accounts, 30-day sessions.
- [Stores](docs/features/stores.md): several stores, a header selector for one store or all stores, opening days and days off.
- [Recording entries](docs/features/recording.md): income and expenses with optional details, one at a time or several rows at once; edit and delete; a warning before saving a possible duplicate.
- [Type a message (พิมพ์ข้อความ)](docs/features/quick-entry.md): one Thai message becomes several entries; unknown items wait for review.
- [Fixed costs](docs/features/fixed-costs.md): per day, per month, or % of sales, carried by each day automatically.
- [Today and History](docs/features/today-and-history.md): a day's profit and entries; a month of entries, with search and filters.
- [Reports and business analysis](docs/features/reports.md): monthly totals, charts, KPIs and advice.
- [Break-even (จุดคุ้มทุน)](docs/features/break-even.md): per store, the sales needed per day to break even, a คุ้ม / เฉียด / ขาดทุน verdict with reasons, and what-if numbers.
- [Activity log](docs/features/activity-log.md): who created, changed or deleted what, and when.
- [Recipe costing](docs/features/recipe-costing.md): ingredient prices and recipes give the planned cost per piece; ingredient photos, brand and shop, and a shopping list per shop.
- [LINE notifications](docs/features/line-notifications.md): a reminder to record on opening days, items waiting for review, and a daily profit summary in LINE.
- [Categories and subcategories](docs/features/categories.md): default categories, extendable, one level of subcategories.
- [Mobile app (PWA)](docs/pwa.md): install on a phone's home screen.

Planned next: recording sales per product. The `transactions` table already holds daily income totals; per-product sales can be added as new tables that roll up into it, without changing reports.

## Quick start

Prerequisites: Node.js 22.12 or later (or 24), npm, and Docker (or any PostgreSQL 14+).

```sh
npm install
docker compose up -d
cp apps/backend/.env.example apps/backend/.env
npm run db:migrate
npm run user:create -- --admin me ชื่อคุณ
npm run dev
```

Open <http://localhost:5173>. Details, environment variables, commands and tests: [docs/development.md](docs/development.md).

## Documentation

| Topic | File |
| --- | --- |
| Setup, environment variables, commands, tests | [docs/development.md](docs/development.md) |
| Technology, project structure, **where to make each kind of change** | [docs/architecture.md](docs/architecture.md) |
| Branches (`main`, `develop`, `hotfix`), the sync rule, releasing | [docs/branching.md](docs/branching.md) |
| API rules (each feature file lists its endpoints) | [docs/api.md](docs/api.md) |
| Deploy on AWS serverless (recommended), backups | [docs/deploy-aws.md](docs/deploy-aws.md) |
| Deploy on one Lightsail server | [docs/deploy-lightsail.md](docs/deploy-lightsail.md) |
