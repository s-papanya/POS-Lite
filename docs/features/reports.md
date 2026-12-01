# Reports and business analysis

## Reports

Monthly totals, a cost **pie chart** by category, profit or loss for each day, and costs by category.

## Business analysis

On the Reports page: KPIs (net margin, average daily sales, break-even sales per day, average spend per bill) and rule-based advice built on marketing and management principles: break-even (CVP), food-cost % vs. price (4P Price), Pareto 80/20 of costs, operating leverage, trend vs. the same days of the previous month, best/slowest weekday (4P Promotion), upsell/cross-sell, sales-channel mix (4P Place) and supplier concentration (Five Forces). Recorded expenses are treated as variable costs; per-day and per-month fixed costs as fixed.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/reports/daily?from&to[&storeId]` | Income, expense, fixed cost, total cost, and profit for each day, plus totals |
| GET | `/reports/by-category?from&to[&storeId]` | Totals by category (recorded entries plus fixed costs) |
| GET | `/reports/monthly?from&to[&storeId]` | Totals for each month (profit trend) |
| GET | `/reports/by-store?from&to` | Totals for each store (store comparison) |

Omitting `storeId` combines all stores.

General API rules (auth, dates, money) are in [../api.md](../api.md).
