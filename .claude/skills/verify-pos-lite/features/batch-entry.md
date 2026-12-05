# Several entries at once (หลายรายการ)

The third Record tab: choose รายจ่าย / ต้นทุน or รายรับ, store and date once, then fill rows of category + amount + optional note and save them all with one button (`POST /transactions/batch`, all or none). A row inherits the category of the row above, a new empty row appears when the last one gets an amount, and empty rows are ignored.

## Sub-features

- `be-validate` a bad amount → `แถวที่ N: กรุณากรอกจำนวนเงินให้ถูกต้อง (ทศนิยมไม่เกิน 2 ตำแหน่ง)`; nothing saved.
- `be-rows` category inheritance, auto-added row, Enter moves to the next row's amount, button `บันทึก N รายการ · <total> บาท`.
- `be-save` status `บันทึกแล้ว N รายการ รวม <total> บาท (<store>)`; one `transactions` row and one `create` audit log per filled row.
- `be-reset` rows cleared after save; entries listed in History.

## How to get to it (user POV)

- Bottom nav `บันทึก` → segment `หลายรายการ`.

## Driving it with Playwright (lib.cjs)

- **Run the journey.** `node .claude/skills/verify-pos-lite/scripts/journeys/batch-entry.cjs` → `RESULT: PASS`. As the member, covers all four sub-features. Not covered: รายรับ rows, removing a row (✕), the all-or-none rollback (covered by the backend test).
- **Rows.** Category `main.locator('select[aria-label="หมวด แถวที่ N"]').selectOption({ label: 'วัตถุดิบ' })`; amount `getByLabel('จำนวนเงิน แถวที่ N')`; note `getByLabel('หมายเหตุ แถวที่ N')`.
- **Save.** `getByRole('button', { name: /^บันทึก \d+ รายการ/ })`.

## Gotchas

- The submit button's name changes with the rows (`บันทึก` only when nothing is filled), so `{ name: 'บันทึก', exact: true }` matches it only when empty.
- `sql()` returns text: compare counts with `'3'`, not `3`.
- Switching รายจ่าย/รายรับ clears every row's own category choice.
