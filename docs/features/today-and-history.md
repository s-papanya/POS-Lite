# Today and History

## Today

Profit or loss, income, and total cost (recorded expenses plus the day's share of fixed costs) for any day, with that day's entries.

## History

Entries for a month, grouped by day.

### Search and filters (ค้นหาและกรองรายการ)

- **Search box**: every word typed must appear in the entry's note, category or subcategory, supplier, sales channel, unit, store, or the name of who recorded it (partial words match, e.g. `ตลาด` finds `ตลาดไท`). A number also finds entries with exactly that amount (`1500` or `1,500`).
- **ตัวกรอง**: income or expense, a main category (includes its subcategories), payment method, and the period: one month (with the month stepper) or the last 365 days.
- While searching or filtering, a summary shows how many entries were found and their total income and expenses.
- The search and filters are kept in the page address, so going back from an entry returns to the same results.

## API

These pages read `/reports/daily` and `/transactions` (see [Reports](reports.md) and [Recording entries](recording.md)).
History's search uses `GET /transactions` with these optional query parameters:

| Parameter | Meaning |
| --- | --- |
| `q` | Search words (at most 100 characters; the first 5 words are used) |
| `kind` | `income` or `expense` |
| `categoryId` | A category; a main category also matches its subcategories |
| `paymentMethod` | `cash`, `transfer`, `card`, `credit` or `other` |
