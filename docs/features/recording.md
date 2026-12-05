# Recording entries

## Recording

Quick entry of income (e.g. the day's sales total) and expenses or costs (ingredients, gas, and so on), with date, category, amount, and note. Entries can be edited and deleted.

## Detailed entries

Optional, under "รายละเอียดเพิ่มเติม": expenses take quantity, unit, unit price (fills in the amount) and supplier; income takes sales channel and number of bills/customers; both take payment method.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET, POST · GET, PUT, DELETE `/:id` | `/transactions` | List (`?from&to[&storeId]`, plus search filters, see [History](today-and-history.md)), create, read, update, delete |
| GET | `/transactions/suggestions` | Recently used suppliers, units and channels |

Omitting `storeId` combines all stores.

General API rules (auth, dates, money) are in [../api.md](../api.md).
