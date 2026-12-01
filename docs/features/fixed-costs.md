# Fixed costs

Recurring costs, active between a start date and an optional end date. Each day automatically carries its share:

- **Per day** (e.g. staff wages): by default only on *open days*, meaning days when that store has at least one income entry. Days with no income count as days off.
- **Per month**: divided by the number of days in that month, and counted every day.
- **% of sales** (e.g. rent as a 10% commission): that percentage of the store's income for the day, so nothing is charged on days without sales.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET, POST · PUT, DELETE `/:id` | `/fixed-costs` | List (`?storeId`), create, update, delete |

Writes require an admin (other users get 403). Fixed costs take `period` = `daily` (`amount`, `openDaysOnly`), `monthly` (`amount`), or `percent_of_sales` (`rate`).

General API rules (auth, dates, money) are in [../api.md](../api.md).
