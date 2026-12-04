# History search and filters (ค้นหาและกรองรายการ)

On ประวัติ, a search box finds entries by any word in the note, category, supplier, channel, unit, store or who recorded them (a number also matches the exact amount), and ตัวกรอง narrows by kind, main category, payment method and period (one month or the last 365 days). A summary shows the number of matches with income and expense totals; filters live in the URL, so going back from an entry keeps them.

## Sub-features

- Text search, several words (all must match), amount with or without `,`.
- ตัวกรอง: ประเภท, หมวด (main category includes subcategories), ชำระด้วย, ช่วงเวลา; the button shows how many are set.
- Result summary with ล้างตัวกรอง; no-match message.
- Search and filters survive opening an entry and pressing back.

## How to get to it (user POV)

Bottom nav ประวัติ → type in the search box at the top; tap ตัวกรอง (top right) for the filter panel.

## Driving it with Playwright (lib.cjs)

- Journey: `scripts/journeys/history-search.cjs` (member; seeds three entries in store A through `/api/transactions` from the page, all tagged with `v.tag()`).
- Search box: `page.getByLabel('ค้นหารายการ')`; typing is debounced 300 ms, so wait on the summary text (`พบ N รายการ`).
- Filter toggle: `getByRole('button', { name: /^ตัวกรอง/ })`; check `aria-expanded` before clicking (the panel can still be open after back).
- Kind buttons are `รายรับ` / `รายจ่าย` with `exact: true`.

## Gotchas

- `sql()` returns strings: convert ids with `Number()` before sending them to the API.
- The summary card is a `<section>` containing `พบ`; scope totals (`−777`, `+4,321`) to it.
