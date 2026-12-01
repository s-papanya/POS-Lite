# Quick entry (พิมพ์ข้อความ)

On the Record page a user types (or dictates) one Thai message listing several purchases or sales. A live preview splits it into items; items whose name matches a category, subcategory or learned word are recorded immediately as entries, everything else (unknown word, no price) is saved as a pending item for an admin. Nothing typed is silently dropped.

## Sub-features

- `qe-preview` live preview (after ~400 ms) shows each item, its category (`✓ <หมวด>`) or `⏳ รอผู้ดูแลตรวจ · ไม่รู้หมวด` / `· ไม่พบราคา`, and the summary line.
- `qe-save` บันทึก records ready items as transactions and pending items in รายการรอตรวจ; shows `บันทึกแล้ว N รายการ · รอผู้ดูแลตรวจ M รายการ`.
- `qe-store-date` store and date come from the message (store name, วันนี้/เมื่อวาน), else the header store / today; overridable with `ร้าน` and `วันที่`.
- `qe-today` Today shows the new entries, updated totals and the pending banner `มี N รายการรอตรวจ` (admin only).
- `qe-member` a member can save; pending items are still created but the banner is admin-only.

## How to get to it (user POV)

- Bottom nav `บันทึก` → segment `พิมพ์ข้อความ` (default mode; the choice is remembered in localStorage `pos-lite:record-mode`).
- Today page `+ บันทึก` link.

## Driving it with Playwright (lib.cjs)

Preconditions: baseline stack; admin logged in; header store `ร้านทดสอบ A`.

- **Run the journey.** `node .claude/skills/verify-pos-lite/scripts/journeys/quick-entry.cjs` → `RESULT: PASS`. It covers `qe-preview`, `qe-save`, `qe-today`.
- **Open.** `nav('บันทึก')`, then `page.getByRole('button', { name: 'พิมพ์ข้อความ' }).click()`.
- **Type.** `page.getByLabel('พิมพ์สิ่งที่ซื้อหรือขายวันนี้').fill('ขายได้ 3000 บาท แก๊ส 400 บาท ผักชี 50 บาท')`.
- **Preview.** Wait for `✓ ยอดขาย`, `✓ ค่าแก๊ส`, `⏳ รอผู้ดูแลตรวจ · ไม่รู้หมวด`, and `รายจ่ายที่จะบันทึกทันที 400 บาท · รอตรวจ 1 รายการ`. Screenshot.
- **Save.** `getByRole('button', { name: 'บันทึก', exact: true }).click()` → text `บันทึกแล้ว 2 รายการ · รอผู้ดูแลตรวจ 1 รายการ`.
- **DB.** New `transactions`: `income ยอดขาย 3000.00` and `expense ค่าแก๊ส 400.00` for store A, today (Bangkok); `quick_entry_items` ขายได้/แก๊ส `recorded`, ผักชี `pending`; two `audit_logs` rows `entity='transaction', action='create'`.
- **Today.** `nav('วันนี้')` → รายรับ `3,000`, `จ่ายจริง 400`, profit card `2,600`, banner `มี 1 รายการรอตรวจ`.
- **No price.** Message `ผักชี` → preview `⏳ รอผู้ดูแลตรวจ · ไม่พบราคา`; amount shows `—`.
- **Store/date override (not yet scripted).** With header `ทุกร้าน`, the `ร้าน` select appears (2+ stores) and must be chosen, else `กรุณาเลือกร้าน`.

## Gotchas

- `หมู` is in the feature docs' examples (docs/features/quick-entry.md) but is **not** a seeded subcategory; it goes to pending in this seed. Use `แก๊ส`/`ขายได้` for guaranteed matches, or add the subcategory first via Settings.
- Preview is debounced; wait for text, not a timer. The preview disappears after save (message is cleared).
- "Today" is the browser's local date — keep `timezoneId: 'Asia/Bangkok'` or the DB date assertion can be off by one around midnight UTC/Bangkok.
- Two elements are named `บันทึก` (nav link and submit button); use `getByRole('button', …, exact: true)`.
- Pending count in the banner is global (all stores), not per selected store.
