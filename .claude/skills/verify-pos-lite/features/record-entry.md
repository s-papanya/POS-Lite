# Record, edit and delete an entry (กรอกทีละรายการ)

The form path for one entry: choose รายรับ or รายจ่าย / ต้นทุน, store, date, category (chip), amount, optional details and note, then save. Entries appear on Today and History; tapping one opens the edit page where it can be changed or deleted.

## Sub-features

- `re-income` save an income entry (ยอดขาย) → status `บันทึกแล้ว: ยอดขาย <amount> บาท (<store>)`.
- `re-expense` save an expense with details (จำนวน, หน่วย, ราคา/หน่วย fills the amount, ซื้อจาก, จ่ายด้วย).
- `re-validate` invalid amount → `กรุณากรอกจำนวนเงินให้ถูกต้อง (ทศนิยมไม่เกิน 2 ตำแหน่ง)`; no category → `กรุณาเลือกหมวด`.
- `re-edit` open from Today/History list → `บันทึกการแก้ไข` updates the row and writes an `update` audit log with before/after.
- `re-delete` `ลบรายการนี้` + confirm removes the row and writes a `delete` audit log.
- `re-history` History (ประวัติรายการ) lists the month's entries grouped by day; MonthStepper changes month.

## How to get to it (user POV)

- Bottom nav `บันทึก` → segment `กรอกทีละรายการ`.
- Edit: Today or `ประวัติ` → tap the entry row (link to `/transactions/<id>`).

## Driving it with Playwright (lib.cjs)

Preconditions: baseline stack; admin or member logged in; header store `ร้านทดสอบ A` (pre-fills the `ร้าน` select).

- **Run the journey.** `node .claude/skills/verify-pos-lite/scripts/journeys/record-entry.cjs` → `RESULT: PASS`. As the member: `re-validate` (3-decimal amount), `re-expense` (2 × 125.25 auto-fills 250.5, supplier, note), `re-history`, `re-edit` (→ 300, update audit with before/after), `re-delete`. Not covered: `re-income` via the form, the `กรุณาเลือกหมวด` error.

- **Open form.** `nav('บันทึก')`; `getByRole('button', { name: 'กรอกทีละรายการ' }).click()`.
- **Kind.** `getByRole('button', { name: 'รายจ่าย / ต้นทุน' }).click()`.
- **Category.** `getByRole('button', { name: 'วัตถุดิบ' }).click()` → chip has `aria-pressed="true"`.
- **Amount + note.** `getByLabel('จำนวนเงิน (บาท)').fill('250.50')`; `getByLabel('หมายเหตุ (ไม่บังคับ)').fill('verify note')`.
- **Save.** `getByRole('button', { name: 'บันทึก', exact: true }).click()` → `getByRole('status')` contains `บันทึกแล้ว: วัตถุดิบ 250.5 บาท (ร้านทดสอบ A)`.
- **DB.** `SELECT kind, amount, note FROM transactions WHERE id > <baseline>` → `expense | 250.50 | verify note`.
- **Edit.** `nav('ประวัติ')`, click the row text `วัตถุดิบ`; change amount; `getByRole('button', { name: 'บันทึกการแก้ไข' })`; DB amount changed and `audit_logs` has `action='update'` for that id.
- **Delete.** On the edit page `page.once('dialog', d => d.accept())`, click `ลบรายการนี้`; row gone; `audit_logs` `action='delete'`.

## Gotchas

- Amount accepts at most 2 decimals; display drops trailing zeros (`250.50` shows `250.5`).
- Details are under the collapsible `รายละเอียดเพิ่มเติม` button (`aria-expanded`); open it before filling จำนวน/หน่วย.
- Unit, channel and payment method are kept after save on purpose; amount and note are cleared.
- With header `ทุกร้าน` the `ร้าน` select starts empty and is required.
