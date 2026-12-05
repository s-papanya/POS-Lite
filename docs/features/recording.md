# Recording entries

## Recording

Quick entry of income (e.g. the day's sales total) and expenses or costs (ingredients, gas, and so on), with date, category, amount, and note. Entries can be edited and deleted.

## Several entries at once (หลายรายการ)

The third tab on the Record page. Pick รายจ่าย or รายรับ, the store and the date once, then fill one row per entry: category (dropdown, subcategories included), amount, and an optional note. A row without its own category uses the row above's, so a run of ingredient purchases needs the category picked once. A new empty row appears when the last one gets an amount, Enter in an amount jumps to the next row, and rows without an amount are ignored. The button shows the count and total (`บันทึก 3 รายการ · 2,100.5 บาท`). All rows are saved together in one database transaction (all or none), each with its own activity-log entry. Up to 50 rows.

## Detailed entries

Optional, under "รายละเอียดเพิ่มเติม": expenses take quantity, unit, unit price (fills in the amount) and supplier; income takes sales channel and number of bills/customers; both take payment method.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET, POST · GET, PUT, DELETE `/:id` | `/transactions` | List (`?from&to[&storeId]`, plus search filters, see [History](today-and-history.md)), create, read, update, delete |
| POST | `/transactions/batch` | Create several entries for one store and date: `{storeId, date, items: [{categoryId, amount, note?, …details}]}` (1–50 items, all or none) |
| GET | `/transactions/suggestions` | Recently used suppliers, units and channels |

Omitting `storeId` combines all stores.

General API rules (auth, dates, money) are in [../api.md](../api.md).
