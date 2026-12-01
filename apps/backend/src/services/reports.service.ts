import * as reportsRepository from "../repositories/reports.repository";
import type { CategoryRow, ReportFilter } from "../repositories/reports.repository";
import * as categoriesRepository from "../repositories/categories.repository";
import * as storesRepository from "../repositories/stores.repository";
import { fromSatang, toSatang } from "../helpers/money";

interface Amounts {
  income: number;
  expense: number;
  fixedCost: number;
  salesLinkedCost: number;
}

function format(a: Amounts) {
  return {
    income: fromSatang(a.income),
    expense: fromSatang(a.expense),
    fixedCost: fromSatang(a.fixedCost),
    totalCost: fromSatang(a.expense + a.fixedCost),
    salesLinkedCost: fromSatang(a.salesLinkedCost),
    // Profit = income − recorded expenses − the day's share of fixed costs.
    profit: fromSatang(a.income - a.expense - a.fixedCost),
  };
}

/** Sums day rows (as satang) into totals. */
function sumDays(
  rows: { income: string; expense: string; fixedCost: string; salesLinkedCost: string }[],
): Amounts {
  const total: Amounts = { income: 0, expense: 0, fixedCost: 0, salesLinkedCost: 0 };
  for (const row of rows) {
    total.income += toSatang(row.income);
    total.expense += toSatang(row.expense);
    total.fixedCost += toSatang(row.fixedCost);
    total.salesLinkedCost += toSatang(row.salesLinkedCost);
  }
  return total;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Today's date in Thailand (UTC+7, no daylight saving), where the stores are. */
function todayInThailand(): string {
  const d = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

function lastDayOfMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return `${month}-${pad(new Date(Date.UTC(y!, m!, 0)).getUTCDate())}`;
}

/**
 * Totals per calendar month, using the same per-day rules as the daily report (fixed costs
 * included). Days after today are not counted, so the current month is month-to-date.
 */
export async function monthly(filter: { storeId?: number; from: string; to: string }) {
  const today = todayInThailand();
  const start = `${filter.from}-01`;
  let end = lastDayOfMonth(filter.to);
  if (end > today) end = today;

  const byMonth = new Map<string, Parameters<typeof sumDays>[0]>();
  if (start <= end) {
    const rows = await reportsRepository.daily({ storeId: filter.storeId, from: start, to: end });
    for (const row of rows) {
      const key = row.date.slice(0, 7);
      const list = byMonth.get(key) ?? [];
      list.push(row);
      byMonth.set(key, list);
    }
  }

  // Every month in the range is listed, including future ones (with zero days).
  const months = [];
  for (let [y, m] = filter.from.split("-").map(Number) as [number, number]; ; ) {
    const key = `${y}-${pad(m)}`;
    const rows = byMonth.get(key) ?? [];
    months.push({ month: key, days: rows.length, ...format(sumDays(rows)) });
    if (key === filter.to) break;
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return { from: filter.from, to: filter.to, storeId: filter.storeId ?? null, today, months };
}

/** Totals per store for a date range (all stores, including closed ones with activity). */
export async function byStore(filter: { from: string; to: string }) {
  const stores = await storesRepository.list(true);
  const results = await Promise.all(
    stores.map(async (store) => {
      const rows = await reportsRepository.daily({ storeId: store.id, from: filter.from, to: filter.to });
      return { store, total: sumDays(rows) };
    }),
  );
  return {
    from: filter.from,
    to: filter.to,
    stores: results
      // Closed stores are only listed when they had activity in the period.
      .filter(({ store, total }) => store.isActive || total.income + total.expense + total.fixedCost !== 0)
      .map(({ store, total }) => ({
        storeId: store.id,
        storeName: store.name,
        isActive: store.isActive,
        ...format(total),
      })),
  };
}

export async function daily(filter: ReportFilter) {
  const rows = await reportsRepository.daily(filter);
  const total: Amounts = { income: 0, expense: 0, fixedCost: 0, salesLinkedCost: 0 };

  const days = rows.map((row) => {
    const amounts: Amounts = {
      income: toSatang(row.income),
      expense: toSatang(row.expense),
      fixedCost: toSatang(row.fixedCost),
      salesLinkedCost: toSatang(row.salesLinkedCost),
    };
    total.income += amounts.income;
    total.expense += amounts.expense;
    total.fixedCost += amounts.fixedCost;
    total.salesLinkedCost += amounts.salesLinkedCost;
    return { date: row.date, ...format(amounts) };
  });

  return { from: filter.from, to: filter.to, storeId: filter.storeId ?? null, days, total: format(total) };
}

interface Bucket {
  categoryId: number;
  name: string;
  recorded: number;
  fixedCost: number;
}

const formatBucket = (b: Bucket) => ({
  categoryId: b.categoryId,
  name: b.name,
  recorded: fromSatang(b.recorded),
  fixedCost: fromSatang(b.fixedCost),
  total: fromSatang(b.recorded + b.fixedCost),
});

const byTotalDesc = (a: Bucket, b: Bucket) => b.recorded + b.fixedCost - (a.recorded + a.fixedCost);

/**
 * Totals per top-level category, each with a breakdown by subcategory. Entries recorded directly
 * on a parent that has subcategories show up as a child with the parent's own id ("ไม่ระบุย่อย").
 */
export async function byCategory(filter: ReportFilter) {
  const [rows, categories] = await Promise.all([
    reportsRepository.byCategory(filter),
    categoriesRepository.list(true),
  ]);
  const names = new Map(categories.map((c) => [c.id, c.name]));

  const parents = new Map<number, Bucket & { kind: CategoryRow["kind"]; children: Bucket[] }>();
  for (const row of rows) {
    const parentId = row.parentId ?? row.categoryId;
    let parent = parents.get(parentId);
    if (!parent) {
      parent = {
        categoryId: parentId,
        name: names.get(parentId) ?? row.name,
        kind: row.kind,
        recorded: 0,
        fixedCost: 0,
        children: [],
      };
      parents.set(parentId, parent);
    }
    const recorded = toSatang(row.recorded);
    const fixedCost = toSatang(row.fixedCost);
    parent.recorded += recorded;
    parent.fixedCost += fixedCost;
    parent.children.push({
      categoryId: row.categoryId,
      name: row.parentId === null ? "ไม่ระบุหมวดย่อย" : row.name,
      recorded,
      fixedCost,
    });
  }

  const result = [...parents.values()]
    .sort((a, b) => (a.kind === b.kind ? byTotalDesc(a, b) : a.kind === "income" ? -1 : 1))
    .map((p) => ({
      ...formatBucket(p),
      kind: p.kind,
      // A breakdown is only useful when subcategories were actually used.
      children: p.children.some((c) => c.categoryId !== p.categoryId)
        ? p.children.sort(byTotalDesc).map(formatBucket)
        : [],
    }));

  return { from: filter.from, to: filter.to, storeId: filter.storeId ?? null, categories: result };
}
