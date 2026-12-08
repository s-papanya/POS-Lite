# Reports and business analysis

## Reports

Monthly totals, a cost **pie chart** by category, profit or loss for each day, and costs by category.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/reports/daily?from&to[&storeId]` | Income, expense, fixed cost, total cost, and profit for each day, plus totals |
| GET | `/reports/by-category?from&to[&storeId]` | Totals by category (recorded entries plus fixed costs) |
| GET | `/reports/monthly?from&to[&storeId]` | Totals for each month (profit trend) |
| GET | `/reports/by-store?from&to` | Totals for each store (store comparison) |

Omitting `storeId` combines all stores.

General API rules (auth, dates, money) are in [../api.md](../api.md).
