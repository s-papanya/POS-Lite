# Recording entries

## Recording

Quick entry of income (e.g. the day's sales total) and expenses or costs (ingredients, gas, and so on), with date, category, amount, and note. Entries can be edited and deleted.

## Several entries at once (หลายรายการ)

The third tab on the Record page. Pick รายจ่าย or รายรับ, the store and the date once, then fill one row per entry: category (dropdown, subcategories included), amount, and an optional note. A row without its own category uses the row above's, so a run of ingredient purchases needs the category picked once. A new empty row appears when the last one gets an amount, Enter in an amount jumps to the next row, and rows without an amount are ignored. The button shows the count and total (`บันทึก 3 รายการ · 2,100.5 บาท`). All rows are saved together in one database transaction (all or none), each with its own activity-log entry. Up to 50 rows.

## Possible duplicates (กันจดซ้ำ)

Saving an entry that looks like one already recorded shows a warning instead of saving: "อาจเป็นรายการซ้ำ",
with the saved entry, who recorded it and when. The user picks **ไม่บันทึก** (the form is cleared) or
**บันทึกซ้ำ** (it really is a second purchase, e.g. two gas tanks). On the หลายรายการ tab the choice is
**กลับไปแก้** (remove the repeated row) or **บันทึกซ้ำ**; nothing in the batch is saved until then. The
พิมพ์ข้อความ tab works the same way, and nothing of the message (not even its pending items) is saved until
the user decides.

An entry looks like a saved one when the store, date and amount are the same and the category is the same
or one is the other's main category (วัตถุดิบ › หมู typed in a message matches วัตถุดิบ picked by hand).
Different subcategories (หมู 500 and ไก่ 500) do not match. Only saved entries are compared: two equal rows
in one batch are not refused, the form just marks the later row "หมวดและจำนวนเงินเหมือนแถวที่ N". Edits and
an admin approving a pending item are not checked. The save button also ignores a second tap while saving.

Entries already recorded twice are easy to find: in Today and History, entries that match another one in
the list by the same rule carry an amber "อาจซ้ำ" badge; open one to delete it.

## Detailed entries

Optional, under "รายละเอียดเพิ่มเติม": expenses take quantity, unit, unit price (fills in the amount) and supplier; income takes sales channel and number of bills/customers; both take payment method.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET, POST · GET, PUT, DELETE `/:id` | `/transactions` | List (`?from&to[&storeId]`, plus search filters, see [History](today-and-history.md)), create, read, update, delete |
| POST | `/transactions/batch` | Create several entries for one store and date: `{storeId, date, items: [{categoryId, amount, note?, …details}]}` (1–50 items, all or none) |

Both POSTs answer **409** `{error: "Possible duplicate", duplicates: [Transaction…]}` when an entry looks like
a saved one (see above) and nothing is saved. Sending the same body with `allowDuplicate: true` saves it anyway.
| GET | `/transactions/suggestions` | Recently used suppliers, units and channels |

Omitting `storeId` combines all stores.

General API rules (auth, dates, money) are in [../api.md](../api.md).
