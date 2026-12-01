# Pending review (รายการรอตรวจ)

Quick-entry items that could not be filed wait here for an admin. The admin picks รายจ่าย/รายรับ and a category, can fix name/amount/quantity/unit, and approves (`บันทึก`) — creating a real entry — or dismisses (`ไม่บันทึก`). By default the word is remembered so the next message files it automatically; learned words are listed and removable on the same page.

## Sub-features

- `pr-list` each card shows store · date · who, the original message, and `ส่วนนี้: <source text>`.
- `pr-approve` choose category, `บันทึก` → transaction created, item status `recorded`, card disappears.
- `pr-remember` checkbox `จำไว้: ครั้งหน้าถ้าพิมพ์ “<name>” ให้ลงหมวดนี้เลย` (on by default) → next quick entry with that word is `✓` immediately.
- `pr-dismiss` `ไม่บันทึก` + confirm → status `dismissed`, no transaction.
- `pr-keywords` learned words list; delete a word.
- `pr-member-denied` members get 403 on the API and no entry point in the UI.

## How to get to it (user POV)

- Today banner `⏳ มี N รายการรอตรวจ` → `ตรวจ →` (admin, only when N > 0).
- Settings (ตั้งค่า) → link to รายการรอตรวจ (admin).
- Direct route `/pending`.

## Driving it with Playwright (lib.cjs)

Preconditions: baseline stack; admin logged in. The journey creates its own pending items.

- **Run the journey.** `node .claude/skills/verify-pos-lite/scripts/journeys/pending-review.cjs` → `RESULT: PASS`. Types two unknown words with a random suffix (`ผักชี<tag> 50 บาท ของแถม<tag> 20 บาท`), opens `/pending` from the Today banner, approves one as วัตถุดิบ with remember, dismisses the other, shows the learned word previews as `✓ วัตถุดิบ`, then deletes the word under `คำที่จำไว้`. Covers all sub-features except `pr-member-denied`.

- **Open.** `nav('วันนี้')`, `page.getByText('ตรวจ →').click()` → URL `/pending`, card containing `ส่วนนี้: ผักชี 50 บาท`.
- **Approve.** Within that card: `getByRole('button', { name: 'วัตถุดิบ' }).click()`, leave remember checked, `getByRole('button', { name: 'บันทึก', exact: true }).click()`; card disappears.
- **DB.** `quick_entry_items` row `ผักชี` → `status='recorded'` with `transaction_id` set; new `transactions` row `expense 50.00` category วัตถุดิบ; a `category_keywords` row for `ผักชี`.
- **Learned word.** Quick-entry `ผักชี 20 บาท` → preview `✓ วัตถุดิบ`.
- **Dismiss.** Create another pending item; `page.once('dialog', d => d.accept())`; `ไม่บันทึก`; status `dismissed`, no new transaction.

## Gotchas

- The banner on Today only renders when the count > 0 and the user is admin; a fresh DB has none, so the journey must create one first.
- The checkbox label only appears once the name field is non-empty.
- Learned words are global across stores, so a fixed word (`ผักชี`) is pending only on the first run; journeys add a random letters-only suffix.
- Item statuses are `pending`, `recorded`, `dismissed` (there is no `approved`).
- Each pending item is a `<section>` card; scope buttons to it (`บันทึก`/`ไม่บันทึก` repeat per card).
