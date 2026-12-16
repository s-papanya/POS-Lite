# Break-even (จุดคุ้มทุน)

Settings → จุดคุ้มทุน (page `/break-even`). For one store, it answers two questions: is the store worth
keeping open, and how much must it sell per opening day to pass break-even. Everyone logged in can view it,
the same as Reports. With "all stores" in the header, the page shows a button per active store, because
break-even only makes sense per store.

## Inputs

| Input | Where it comes from |
| --- | --- |
| Average sales per opening day | Income ÷ days **with income** over the last 30, 90 (default) or 180 days, ending yesterday (today is still being recorded) |
| Recorded cost % | Recorded expenses ÷ income over the same days (ingredients, purchases) |
| Fixed costs | The store's fixed-cost rules in force today (ended and not-yet-started rules are left out) |
| Opening days per month | This month's days whose weekday is an opening day, minus วันหยุดพิเศษ (see [Stores](stores.md)) |

Fixed-cost rules count by how they behave in a month:

- **Per month**: the amount.
- **Per day, every day**: amount × days in the month.
- **Per day, only on open days** (e.g. wages): amount × opening days, so it changes with the days open.
- **% of sales** (e.g. GP): not fixed. Its rate is added to the recorded cost %, giving the share of each
  baht of sales that goes to costs that grow with sales.

## Calculation

With *F* = fixed costs in the month, *v* = recorded cost % + % rules, *D* = opening days:

- Break-even sales per month = *F* ÷ (1 − *v*); per opening day = that ÷ *D*.
- Margin of safety = (average sales − break-even per day) ÷ average sales.
- Verdict: **คุ้ม** at a margin of 15% or more, **เฉียด** when profitable by less than that, **ขาดทุน**
  below break-even or when *v* ≥ 100% (no amount of sales covers the costs). With fewer than 7 days of
  sales there is no verdict (**ยังบอกไม่ได้**) until an expected sales figure is typed in.

The page explains the verdict in Thai (sales vs. target, the cost %, fixed costs and the biggest one, days
open, the month's projected profit) and, when close or losing, what would change it: how much more to sell,
how much fixed cost to cut, how much of the fixed costs sales still pay for (closing may lose more if rent
has to be paid anyway), and whether a day's sales cover that day's wages.

## What-if (ลองเปลี่ยนตัวเลข)

Average sales, opening days, the recorded cost %, and each fixed-cost rule's amount or rate can be changed
to try other numbers; everything recalculates at once. Nothing is saved. `กลับเป็นตัวเลขจริง` goes back to
the real figures, and changing the store or the period drops the changes. If recipes have selling prices,
their average cost % (see [Recipe costing](recipe-costing.md); not weighted by sales) is offered as a
value to try.

The math is in `apps/frontend/src/features/breakEven/` (tested there); the API only gathers the inputs.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/break-even?storeId[&days=30\|90\|180]` | The inputs above for one store: `window` (sales days, income, expense, average, cost rate), `month` (opening days, days off), `fixedCosts` (rules in force today with their `kind`: `monthly`, `daily`, `perOpenDay`, `percentOfSales`) |

Any logged-in user. `storeId` is required; an unknown store gives 404.

General API rules (auth, dates, money) are in [../api.md](../api.md).
