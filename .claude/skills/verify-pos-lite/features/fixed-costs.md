# Fixed costs (ค่าใช้จ่ายประจำ)

Admins define recurring costs per store between a start date and optional end date. Each day carries its share: per day (optionally only on open days = days with income), per month (÷ days in month, every day), or % of the day's sales. Today, History totals and Reports include them as `ประจำ`.

## Sub-features

- `fc-daily-open` per-day amount charged only on days with at least one income entry (default).
- `fc-daily-all` per-day amount charged every day.
- `fc-monthly` monthly amount ÷ days in month, every day.
- `fc-percent` percentage of that day's income for that store.
- `fc-range` no charge before start date or after end date.
- `fc-edit-delete` edit and delete from the list.

## How to get to it (user POV)

- `ตั้งค่า` → card `ค่าใช้จ่ายประจำ` → `+ เพิ่มค่าใช้จ่ายประจำ` (disabled with no active store) → form; tap an existing cost to edit/delete.

## Driving it with Playwright (lib.cjs)

Preconditions: baseline stack; admin logged in. The journey makes its own fresh store and today's income.

- **Run the journey.** `node .claude/skills/verify-pos-lite/scripts/journeys/fixed-costs.cjs` → `RESULT: PASS`. Fresh store + `ขายได้ 3000 บาท`, then 10% of sales, 3000/month, 200/open day; Today shows `ประจำ` = 300 + round(3000/days in month, 2) + 200 (596.77 in a 31-day month) and matches `/api/reports/daily`; yesterday is 0 (before start date); editing 200→250 and deleting the monthly one gives 550.00. Not covered: `fc-daily-all`, end dates.

- **Open form.** `nav('ตั้งค่า')`; `getByRole('button', { name: '+ เพิ่มค่าใช้จ่ายประจำ' }).click()`.
- **Fill.** `getByLabel('ชื่อ เช่น ค่าแรงลูกจ้าง, ค่าเช่าร้าน').fill('ค่าเช่า verify')`; `card.locator('label:has(> span:text-is("ร้าน")) select').selectOption({ label: store })`; under `คิดค่าใช้จ่ายแบบ` click `getByRole('button', { name: '% ยอดขาย' })` (others: `ต่อวัน`, `ต่อเดือน`); `getByLabel('เปอร์เซ็นต์ของยอดขายในวันนั้น (%)').fill('10')`; `getByLabel('เริ่มนับวันที่')` = today.
- **Save.** `getByRole('button', { name: 'บันทึก', exact: true })` (`ยกเลิก` cancels); the card lists the new cost.
- **Effect.** `nav('วันนี้')` → `จ่ายจริง X · ประจำ 300` (10% of 3000) and note `ต้นทุนรวมค่าใช้จ่ายประจำของวันนี้แล้ว 300 บาท`.
- **DB.** `SELECT name, period, rate FROM fixed_costs WHERE id > <baseline>`; cross-check `GET /api/reports/daily?from=<today>&to=<today>&storeId=<A>` → `total.fixedCost = "300.00"`.

## Gotchas

- `ต่อวัน` shows an open-days-only checkbox (`วันที่ไม่มีการบันทึกรายรับ ถือว่าเป็นวันหยุด…`), checked by default.
- Open-days-only per-day costs show 0 on a day with no income: seed income first or the proof is vacuous.
- Fixed costs are not rows in `transactions`; prove them through Today/Reports totals and `fixed_costs`.
