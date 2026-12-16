---
name: verify-pos-lite
description: Launch and drive POS-Lite (the Thai, mobile-first store finance web app in this repo) in a fully isolated throwaway stack — its own PostgreSQL cluster on port 55432 and app on 3901 — then prove a feature through the real browser UI with Playwright and check the database side effects. Use when asked to verify, run, screenshot, or prove a change to POS-Lite works in the real app, without touching the dev database, apps/backend/.env, or any deployed data.
---

# Verify POS-Lite

POS-Lite is a React + Express + PostgreSQL web app (Thai UI, phone-first). The surface a user touches is the **web UI**; the `/api` is secondary (the UI is the proof, API/DB reads are supporting evidence). Everything here runs against a **separate copy**: a throwaway Postgres cluster in `/tmp/pos-lite-verify`, database `pos_lite_verify`, never port 5432, never `apps/backend/.env`, never Neon/Lightsail.

All paths below are relative to the repo root. Helpers:

- `.claude/skills/verify-pos-lite/scripts/verify.sh` — `up`, `doctor`, `down`, `env`
- `.claude/skills/verify-pos-lite/scripts/lib.cjs` — Playwright harness (login, store selector, nav, screenshots, API log, read-only SQL)
- `.claude/skills/verify-pos-lite/scripts/journeys/*.cjs` — one runnable journey per feature in the map (quick-entry, record-entry, pending-review, fixed-costs, reports, auth-roles, recipe-costing, recipe-shopping, recipe-steps, history-search, line-notifications, store-closures); copy one to write a new journey
- `.claude/skills/verify-pos-lite/scripts/run-all.sh` — runs every journey (or the named ones) and prints a PASS/FAIL summary
- `.claude/skills/verify-pos-lite/features/` — the feature map (what to prove and how). Read `features/README.md` before driving.

## Isolation guarantees (why it cannot touch real data)

- Own cluster: `initdb` into `$VERIFY_HOME/pgdata` (default `/tmp/pos-lite-verify`), listening only on `127.0.0.1:55432`, trust auth. `verify.sh` refuses to run if its URL is not `127.0.0.1:<port>/pos_lite_verify` or the port is 5432.
- The backend runs under `env -i` with cwd `$VERIFY_HOME`, so `dotenv` never loads `apps/backend/.env` and no `ORIGIN_SECRET`/`NODE_ENV`/`DATABASE_URL_SSM_PARAM` leaks in.
- `lib.cjs`'s `sql()` only accepts the `pos_lite_verify` URL.
- Ports already in use by something else make `up` stop with an error instead of reusing them. Two stacks side by side: give the second one its own `VERIFY_HOME`, `VERIFY_PG_PORT`, `VERIFY_APP_PORT` (and `VERIFY_PG_PORT`/`VERIFY_APP_PORT` for journeys). Never drive an instance you did not start.

## Launch

```bash
.claude/skills/verify-pos-lite/scripts/verify.sh up
```

What it does: `npm run build` (both workspaces; log in `$VERIFY_HOME/logs/build.log`) → initdb/start Postgres if needed → create `pos_lite_verify` → run migrations + seeds (`dist/scripts/migrate.js`) → start `node apps/backend/dist/index.js` with `FRONTEND_DIST` so pages and API share `http://127.0.0.1:3901` → wait for `/api/health` → seed through the real scripts/API: admin `verify_admin`, member `verify_member` (password `verify-pass-123` for both), stores `ร้านทดสอบ A` and `ร้านทดสอบ B` → run `doctor`.

**Ready** = the last line `verify: READY http://127.0.0.1:3901 …` and exit 0 (doctor passed, including an actual admin login and seeded stores — not just a process answering).

- Requires `npm ci` done once (node_modules present). Postgres binaries come from `/usr/lib/postgresql/*/bin` (override with `PG_BIN`). As root, Postgres runs as the `postgres` user.
- `up --no-build` skips the build when `dist/` is already current (doctor flags a stale build).
- `up` is idempotent: re-running on a live stack keeps the DB and the running app. To verify a code change, run `down` then `up` (rebuilds and restarts node; the app does not hot-reload).
- Seed data contains only the default categories, two users and two stores. No transactions, fixed costs or subcategories (e.g. no `วัตถุดิบ › หมู`); a journey creates what it needs through the UI.

## Doctor

```bash
.claude/skills/verify-pos-lite/scripts/verify.sh doctor
```

Read-only. Checks: our Postgres cluster is up on 55432; `pos_lite_verify` is migrated; the recorded app pid is alive **and** owns the listening port (`lsof`); `/api/health`; the SPA is served; the build is newer than every file in `apps/*/src` (otherwise you would prove old code); admin login works; seed stores exist. Ends with `doctor: usable` (exit 0) or `doctor: NOT usable` (exit 1). Run it first whenever anything looks off.

## Drive

Browser = Playwright (pre-installed; `require('playwright')` works from anywhere). Run everything, or only the journeys for the feature you changed, from the repo root:

```bash
.claude/skills/verify-pos-lite/scripts/run-all.sh
```

```bash
.claude/skills/verify-pos-lite/scripts/run-all.sh reports fixed-costs
```

```bash
node .claude/skills/verify-pos-lite/scripts/journeys/quick-entry.cjs
```

Each journey prints its steps and ends with `RESULT: PASS|FAIL  evidence=<dir>` (exit 1 on failure). Journeys are independent and rerunnable on a non-empty DB: each creates its own preconditions through the UI (a fresh store with a random suffix where totals matter) and asserts only rows newer than its baseline. A full run takes about 20 s.

New journey skeleton (save under `scripts/journeys/<name>.cjs`):

```js
const v = require('../lib.cjs');
v.run('<name>', async ({ page, step, shot, sql, login, selectStore, nav, quickEntry, addStore, apiGet }) => {
  await login('admin');                 // or 'member'; fills ชื่อผู้ใช้ / รหัสผ่าน, clicks เข้าสู่ระบบ
  await selectStore(v.STORES.a);        // header <select aria-label="เลือกร้าน">; 'ทุกร้าน' = all stores
  await nav('บันทึก');                  // bottom nav: วันนี้ | ประวัติ | บันทึก | รายงาน | ตั้งค่า
  await shot('before');
  // ... act through the UI, wait on visible text/roles, then:
  v.expectEqual(sql(`SELECT ...`), [[...]], 'what');   // read-only DB check of the side effect
});
```

Other helpers: `quickEntry(message, expectedResultText)` saves a พิมพ์ข้อความ message through the Record page; `addStore(name)` adds a store in Settings and returns its id; `apiGet('/reports/daily?…')` reads the API with the page's session; `v.tag()` random letters (never digits — quick entry reads digits as prices); `v.fmt('3000.00')` → `3,000` as the app shows money; `v.maxId(table)` for baselines; `v.todayBangkok()`.

Browser context: 390×844 phone, `locale th-TH`, `timezoneId Asia/Bangkok` (the app's "today" is the browser's local date), service workers blocked. Stable handles in this app:

- Form fields are `<label><span>TEXT</span><input/></label>` → `page.getByLabel('จำนวนเงิน (บาท)')`, `getByLabel('วันที่')`, `getByLabel('ร้าน')`, `getByLabel('หมายเหตุ (ไม่บังคับ)')`, `getByLabel('พิมพ์สิ่งที่ซื้อหรือขายวันนี้')`.
- Segmented toggles and category chips are buttons: `getByRole('button', { name: 'รายจ่าย / ต้นทุน' })`, `getByRole('button', { name: 'ค่าแก๊ส' })` (chips expose `aria-pressed`).
- Submit is `getByRole('button', { name: 'บันทึก', exact: true })` (exact — the nav link is also named บันทึก).
- Date steppers: `getByRole('button', { name: 'ก่อนหน้า' })` / `'ถัดไป'`; Today's hidden date input `getByLabel('เลือกวันที่')`.
- Delete/close actions call `window.confirm` — register `page.once('dialog', d => d.accept())` before clicking.
- Every `Card` is a `<section>`: scope to one with `page.locator('section', { hasText: '…' })` or `{ has: page.getByRole('heading', { name: '…' }) }`.
- A `<select>`'s accessible name includes its selected option, so `getByLabel('ร้าน', { exact: true })` misses it; use `locator('label:has(> span:text-is("ร้าน")) select')`.
- Text that is also a store name matches hidden `<option>`s in the header; scope with `getByRole('main')`.
- Store rename uses `window.prompt` — `page.once('dialog', d => d.accept('ชื่อใหม่'))`.

API-only probing (supporting evidence, not proof of UI behaviour):

```bash
eval "$(.claude/skills/verify-pos-lite/scripts/verify.sh env)"
curl -sS -c /tmp/pos-lite-verify/jar -H 'content-type: application/json' -d "{\"username\":\"$ADMIN_USER\",\"password\":\"$PASSWORD\"}" "$BASE_URL/api/auth/login"
curl -sS -b /tmp/pos-lite-verify/jar "$BASE_URL/api/reports/daily?from=2026-12-01&to=2026-12-01"
psql "$DATABASE_URL" -c 'SELECT id, kind, amount FROM transactions ORDER BY id DESC LIMIT 5'
```

## Evidence

Each journey writes to `.verify-evidence/<journey>-<UTC timestamp>/` at the repo root (git-ignored; override with `VERIFY_EVIDENCE`):

- `NN-<label>.png` — full-page phone screenshots at each `shot()`, plus `NN-failure.png` on failure
- `steps.log` — timestamped actions, DB query results, and the final `RESULT` line
- `api.json` — every `/api` request the page made (method, path, status, request body)

Proof standards:

- Drive the real user path (nav links, form fields, buttons). Do not call the API to create the thing you are proving, and do not set React state or localStorage directly. Seeding preconditions through the API is fine; say so in the report.
- Capture the action and the resulting state: a screenshot before submit (e.g. the live preview) and after (the confirmation and the page that shows the result).
- Verify side effects with `sql()`: rows in `transactions`, `quick_entry_items`, `fixed_costs`, `stores`, `users`, and the `audit_logs` row each create/update/delete writes. Compare against a baseline `max(id)` taken at the start so reruns on a non-empty DB still assert exactly the new rows.
- No mocks. The only external systems (AWS, Neon) are simply not involved in the local stack.
- Report with the evidence directory path and which feature/entry point from the map you exercised. A path you did not drive is "not verified", not "verified via another path".

## Cleanup

```bash
.claude/skills/verify-pos-lite/scripts/verify.sh down
```

Kills exactly the app pid that `up` recorded, stops our Postgres cluster with `pg_ctl`, and deletes `$VERIFY_HOME/pgdata` and `run/`. Logs in `$VERIFY_HOME/logs` and everything in `.verify-evidence/` are kept. `down --keep-db` stops processes but keeps the data for a later `up --no-build`. Never `pkill node`/`pkill postgres`: the user's own dev server may be running. Run `down` after a failed iteration too.
