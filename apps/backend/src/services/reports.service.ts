import * as reportsRepository from "../repositories/reports.repository";
import type { CategoryRow, ReportFilter } from "../repositories/reports.repository";
import * as categoriesRepository from "../repositories/categories.repository";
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
