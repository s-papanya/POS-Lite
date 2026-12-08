# POS-Lite verification map

This directory is the maintained source for verifying POS-Lite's user-facing behaviour. Read this index before driving the app, then use the matching feature file as the recipe. Harness and helpers are described in `../SKILL.md`.

## Baseline preconditions

- Stack started by this run with `.claude/skills/verify-pos-lite/scripts/verify.sh up` and `verify.sh doctor` reports `doctor: usable`.
- App at `http://127.0.0.1:3901` (pages and `/api` on one origin), DB `pos_lite_verify` on `127.0.0.1:55432` — a throwaway copy, never the real data.
- Seed: admin `verify_admin`, member `verify_member` (password `verify-pass-123`), stores `ร้านทดสอบ A`, `ร้านทดสอบ B`, the default categories (ยอดขาย, รายรับอื่นๆ, วัตถุดิบ, ค่าแรง, ค่าเช่า, ค่าไฟ/ค่าน้ำ, ค่าแก๊ส, บรรจุภัณฑ์, รายจ่ายอื่นๆ). Nothing else: no entries, fixed costs, subcategories or learned words.
- Never drive an instance this run did not start.

## Driving conventions

- Browser: Playwright through `scripts/lib.cjs` (`v.run`, `login`, `selectStore`, `nav`, `shot`, `sql`), phone viewport, `th-TH`, `Asia/Bangkok`.
- Prefer label text (`getByLabel`), roles with accessible names, and visible Thai text over CSS classes or position. All UI text is Thai; copy it exactly.
- Take a baseline `max(id)` of the tables you will touch at the start; assert only the new rows, so reruns on a non-empty DB still prove exactly this run.
- `window.confirm` / `window.prompt` dialogs must be handled with `page.once('dialog', …)` before the click.

## Proof and skip reporting

- Capture the user action (screenshot before submit) and the resulting state (confirmation text plus the page that displays the result).
- Mutations: read the stored rows with `sql()` (and `audit_logs`) as a second, independent view.
- Report the evidence directory (`.verify-evidence/<journey>-<timestamp>/`) and the feature ID + entry point used.
- A path you could not drive is reported as not verified with the unmet precondition; never claim it via a different entry point.

## Feature entry contract

Each feature file starts with an H1 and one paragraph of user-visible behaviour, then exactly four H2s in order: `Sub-features`, `How to get to it (user POV)`, `Driving it with Playwright (lib.cjs)`, `Gotchas`.

## Features

Every feature has a runnable journey `scripts/journeys/<file>.cjs` with the same name as its map file; `scripts/run-all.sh` runs them all.

- [Quick entry (พิมพ์ข้อความ)](./quick-entry.md) — type one Thai message; recognised items are recorded, unknown ones wait for review.
- [Record, edit and delete an entry (ทีละรายการ)](./record-entry.md) — the form path for an expense with details, plus edit and delete from History.
- [Several entries at once (หลายรายการ)](./batch-entry.md) — rows of category + amount saved together with one button.
- [Pending review (รายการรอตรวจ)](./pending-review.md) — admin approves or dismisses quick-entry items, teaches and forgets words.
- [Fixed costs (ค่าใช้จ่ายประจำ)](./fixed-costs.md) — recurring costs that change each day's profit.
- [Reports (รายงาน)](./reports.md) — monthly totals, daily profit, cost by category, store comparison, analysis.
- [Recipe costing (สูตรและต้นทุนขนม)](./recipe-costing.md) — ingredient prices, recipes, cost per piece, recalculation on price change.
- [Ingredient photos and shopping list (ต้องซื้อ)](./recipe-shopping.md) — photo upload, brand and shop, what to buy per shop for a bake plan.
- [Recipe photo, steps and video (วิธีทำ)](./recipe-steps.md) — recipe photo, steps with a photo or short looping clip, step-by-step full-screen view, YouTube link or uploaded clip.
- [History search and filters](./history-search.md) — search box, ตัวกรอง, result totals, filters kept after back.
- [Days off](./store-closures.md) — ปิดร้านวันนี้ on Today, planned holidays in Settings.
- [LINE notifications](./line-notifications.md) — admin LINE settings page (connected state seeded; real LINE not reachable).
- [Login and roles](./auth-roles.md) — login, users, store management, activity log, member limits.
