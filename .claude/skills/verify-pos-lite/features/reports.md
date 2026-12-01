# Reports (รายงาน)

A monthly view for the selected store or all stores: summary cards (กำไร/รายรับ/ต้นทุนรวม with change vs previous month), a cost pie by category, daily profit/loss bars (กำไรขาดทุนรายวัน), costs by category (ต้นทุนแยกตามหมวด), a per-store comparison (เทียบแต่ละร้าน, all-stores view) and rule-based business analysis (วิเคราะห์ธุรกิจ) plus a monthly profit trend (แนวโน้มกำไรรายเดือน).

## Sub-features

- `rp-summary` month totals equal the sum of the daily report (entries + fixed costs).
- `rp-daily` one bar per day; values match `/api/reports/daily`.
- `rp-category` cost by category with subcategory breakdown; matches `/api/reports/by-category`.
- `rp-stores` store comparison appears with header `ทุกร้าน`.
- `rp-insights` KPI and advice cards render without page errors.
- `rp-month` MonthStepper `ก่อนหน้า`/`ถัดไป` changes the month.

## How to get to it (user POV)

- Bottom nav `รายงาน`.

## Driving it with Playwright (lib.cjs)

Preconditions: baseline stack; admin logged in. The journey makes a fresh store with income 2000 and ค่าแก๊ส 300 today.

- **Run the journey.** `node .claude/skills/verify-pos-lite/scripts/journeys/reports.cjs` → `RESULT: PASS`. Single-store totals (profit 1,700) equal `/api/reports/daily`, ค่าแก๊ส in `ต้นทุนแยกตามหมวด` matches `/api/reports/by-category`, no store comparison for one store, `ทุกร้าน` shows the comparison with the new store, month stepper goes back a month, no page errors.

- **Open.** `selectStore('ทุกร้าน')`; `nav('รายงาน')` → heading `รายงาน`.
- **Totals.** Read `section[aria-label^="กำไร"]` text (on Reports the label is `กำไรเดือนนี้ (ถึงวันนี้)`); compare with `GET /api/reports/daily?from=<month start>&to=<today>` (the page stops at today in the current month) `total.profit` (formatted with `th-TH`, max 2 decimals).
- **Sections.** Headings `กำไรขาดทุนรายวัน`, `ต้นทุนแยกตามหมวด`, `เทียบแต่ละร้าน`, `วิเคราะห์ธุรกิจ` visible. Screenshot.
- **Store filter.** `selectStore(v.STORES.a)` → `เทียบแต่ละร้าน` disappears and totals equal store A only.
- **No errors.** `steps.log` contains no `PAGE ERROR`.

## Gotchas

- With no data the page shows empty states; analysis advice needs several days of entries to say anything meaningful — seed across multiple days if proving `rp-insights` content.
- Change badges compare with the previous month; a fresh DB has none, so badges are absent rather than 0%.
- Profit card label switches to `ขาดทุน` and red when negative.
