# Type a message (พิมพ์ข้อความ)

On the Record page, type (or dictate with the keyboard mic) everything at once, e.g. `วันนี้ลงทุนร้านก๋วยเตี๋ยวซื้อหมู 2 กิโล 500 บาท ไก่ 2 กิโล 500 บาท`. A rule-based parser (no AI service, no cost) splits it into items with quantity, unit and price, recognises the store and วันนี้/เมื่อวาน, and shows a live preview.

- Items whose name matches a category or subcategory (หมู → วัตถุดิบ › หมู, แก๊ส → ค่าแก๊ส, ขายได้ → ยอดขาย) or a learned word are recorded immediately.
- Anything else (unknown name, no price) is **not** recorded; it waits in **รายการรอตรวจ** (admin, linked from Today and Settings). The admin picks the category, can fix the name/amount, and by default the word is remembered so the next message files it automatically. Learned words can be removed there. Nothing from a message is ever silently dropped.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/quick-entries/preview` · `/quick-entries` | Parse a message (`{message, today}`), or save it (`{message, storeId, date, allowDuplicate?}`); saving answers 409 "Possible duplicate" like [recording](recording.md#possible-duplicates-กันจดซ้ำ) when a recognised item matches a saved entry, and saves nothing |
| GET | `/quick-entries/pending/count` | Number of items waiting for approval |
| GET · POST `/items/:id/approve` · `/items/:id/dismiss` | `/quick-entries/pending` | **Admin.** Pending items; approve (`name, categoryId, amount, quantity?, unit?, remember`) or dismiss |
| GET · DELETE `/:id` | `/quick-entries/keywords` | **Admin.** Learned words |

General API rules (auth, dates, money) are in [../api.md](../api.md).
