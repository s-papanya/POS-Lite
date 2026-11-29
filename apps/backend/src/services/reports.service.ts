import * as reportsRepository from "../repositories/reports.repository";
import type { ReportFilter } from "../repositories/reports.repository";
import { fromSatang, toSatang } from "../helpers/money";

interface Amounts {
  income: number;
  expense: number;
  fixedCost: number;
}

function format(a: Amounts) {
  return {
    income: fromSatang(a.income),
    expense: fromSatang(a.expense),
    fixedCost: fromSatang(a.fixedCost),
    totalCost: fromSatang(a.expense + a.fixedCost),
    // Profit = income − recorded expenses − the day's share of fixed costs.
    profit: fromSatang(a.income - a.expense - a.fixedCost),
  };
}

export async function daily(filter: ReportFilter) {
  const rows = await reportsRepository.daily(filter);
  const total: Amounts = { income: 0, expense: 0, fixedCost: 0 };

  const days = rows.map((row) => {
    const amounts: Amounts = {
      income: toSatang(row.income),
      expense: toSatang(row.expense),
      fixedCost: toSatang(row.fixedCost),
    };
    total.income += amounts.income;
    total.expense += amounts.expense;
    total.fixedCost += amounts.fixedCost;
    return { date: row.date, ...format(amounts) };
  });

  return { from: filter.from, to: filter.to, storeId: filter.storeId ?? null, days, total: format(total) };
}

export async function byCategory(filter: ReportFilter) {
  const rows = await reportsRepository.byCategory(filter);
  const categories = rows.map((row) => {
    const recorded = toSatang(row.recorded);
    const fixedCost = toSatang(row.fixedCost);
    return {
      categoryId: row.categoryId,
      name: row.name,
      kind: row.kind,
      recorded: fromSatang(recorded),
      fixedCost: fromSatang(fixedCost),
      total: fromSatang(recorded + fixedCost),
    };
  });
  return { from: filter.from, to: filter.to, storeId: filter.storeId ?? null, categories };
}
