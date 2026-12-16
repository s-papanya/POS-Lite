// Gathers the inputs of the break-even page for one store. The break-even math itself runs in the
// browser (features/breakEven/breakEven.ts) so what-if changes recompute instantly.
import * as breakEvenRepository from "../repositories/breakEven.repository";
import * as fixedCostsRepository from "../repositories/fixedCosts.repository";
import * as storeClosuresRepository from "../repositories/storeClosures.repository";
import * as storesRepository from "../repositories/stores.repository";
import { notFound } from "../helpers/httpError";
import { fromSatang, toSatang } from "../helpers/money";

const DAY_MS = 86_400_000;
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const addDays = (date: string, days: number) => iso(new Date(Date.parse(date) + days * DAY_MS));
const daysIn = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();

/** Today's date in Thailand (UTC+7, no daylight saving), where the stores are. */
function todayInThailand(): string {
  return iso(new Date(Date.now() + 7 * 60 * 60 * 1000));
}

/**
 * How a fixed-cost rule behaves in a month:
 *   monthly       → the amount once a month
 *   daily         → the amount every calendar day (openDaysOnly = false)
 *   perOpenDay    → the amount on each day the store opens (openDaysOnly = true)
 *   percentOfSales→ rate % of sales, so it is a variable cost, not a fixed one
 */
export type CostKind = "monthly" | "daily" | "perOpenDay" | "percentOfSales";

function costKind(f: fixedCostsRepository.FixedCost): CostKind {
  if (f.period === "monthly") return "monthly";
  if (f.period === "percent_of_sales") return "percentOfSales";
  return f.openDaysOnly ? "perOpenDay" : "daily";
}

/** Days of `month` (YYYY-MM) whose weekday is an opening day and that no closure covers. */
export function plannedOpenDays(
  month: string,
  openWeekdays: number[],
  closures: { startDate: string; endDate: string }[],
) {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const daysInMonth = daysIn(month);
  let open = 0;
  let closed = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const date = `${month}-${pad(d)}`;
    if (!openWeekdays.includes(new Date(Date.UTC(y, m - 1, d)).getUTCDay())) continue;
    if (closures.some((c) => c.startDate <= date && c.endDate >= date)) closed += 1;
    else open += 1;
  }
  return { daysInMonth, openDays: open, closedDays: closed };
}

export async function forStore(query: { storeId: number; days: number }) {
  const store = await storesRepository.findById(query.storeId);
  if (!store) throw notFound("Store");

  const today = todayInThailand();
  // Today is still being recorded, so the window ends yesterday.
  const to = addDays(today, -1);
  const from = addDays(to, -(query.days - 1));
  const month = today.slice(0, 7);
  const monthEnd = `${month}-${pad(daysIn(month))}`;

  const [sales, rules, closures] = await Promise.all([
    breakEvenRepository.salesWindow(store.id, from, to),
    fixedCostsRepository.list(store.id),
    storeClosuresRepository.list({ storeId: store.id, from: `${month}-01`, to: monthEnd }),
  ]);

  const income = toSatang(sales.income);
  const expense = toSatang(sales.expense);
  const planned = plannedOpenDays(month, store.openWeekdays, closures);

  return {
    store: { id: store.id, name: store.name, isActive: store.isActive, openWeekdays: store.openWeekdays },
    today,
    window: {
      from,
      to,
      days: query.days,
      salesDays: sales.salesDays,
      income: fromSatang(income),
      expense: fromSatang(expense),
      /** Income ÷ days with sales; null without sales. */
      averageDailySales: sales.salesDays > 0 ? fromSatang(Math.round(income / sales.salesDays)) : null,
      /** Recorded expenses ÷ income (e.g. 0.42 = 42%); null without sales. */
      recordedCostRate: income > 0 ? Math.round((expense / income) * 10_000) / 10_000 : null,
    },
    month: { month, ...planned },
    // Rules in force today; ended and not-yet-started ones do not count.
    fixedCosts: rules
      .filter((f) => f.startDate <= today && (f.endDate === null || f.endDate >= today))
      .map((f) => ({
        id: f.id,
        name: f.name,
        categoryName: f.categoryName,
        kind: costKind(f),
        amount: f.amount,
        rate: f.rate,
      })),
  };
}
