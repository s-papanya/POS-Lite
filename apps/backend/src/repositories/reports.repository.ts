import { pool } from "../configs/db";
import type { Kind } from "./categories.repository";

export interface ReportFilter {
  storeId?: number;
  from: string;
  to: string;
}

// Each fixed cost's share for one day, rounded to satang. Only days between start_date and
// end_date (inclusive) count.
//   daily             → the amount; with open_days_only, only on days the store has income
//   monthly           → the amount divided by the number of days in that calendar month
//   percent_of_sales  → rate % of the store's income that day (0 on days without sales)
// Expects $1 = from, $2 = to, $3 = storeId or NULL.
const FIXED_COST_SHARES = `
  SELECT d.day::date AS date, f.category_id, f.period,
         ROUND(CASE f.period
                 WHEN 'daily' THEN f.amount
                 WHEN 'monthly' THEN f.amount / EXTRACT(DAY FROM date_trunc('month', d.day)
                                                         + INTERVAL '1 month' - INTERVAL '1 day')
                 ELSE COALESCE(si.income, 0) * f.rate / 100
               END, 2) AS share
    FROM generate_series($1::date, $2::date, INTERVAL '1 day') AS d(day)
    JOIN fixed_costs f
      ON f.start_date <= d.day::date
     AND (f.end_date IS NULL OR f.end_date >= d.day::date)
     AND ($3::int IS NULL OR f.store_id = $3)
    LEFT JOIN (
      SELECT store_id, date, SUM(amount) AS income
        FROM transactions
       WHERE kind = 'income' AND date BETWEEN $1 AND $2
       GROUP BY store_id, date
    ) si ON si.store_id = f.store_id AND si.date = d.day::date
   WHERE NOT (f.period = 'daily' AND f.open_days_only AND si.income IS NULL)
     AND NOT (f.period = 'percent_of_sales' AND si.income IS NULL)`;

export interface DailyRow {
  date: string;
  income: string;
  expense: string;
  fixedCost: string;
  /** The part of fixedCost charged as a % of sales (it grows with sales, so it is variable). */
  salesLinkedCost: string;
}

/** One row per day in the range (including days with no records). */
export async function daily({ storeId, from, to }: ReportFilter): Promise<DailyRow[]> {
  const { rows } = await pool.query<DailyRow>(
    `WITH days AS (
       SELECT d::date AS date FROM generate_series($1::date, $2::date, INTERVAL '1 day') AS d
     ),
     tx AS (
       SELECT date,
              SUM(amount) FILTER (WHERE kind = 'income') AS income,
              SUM(amount) FILTER (WHERE kind = 'expense') AS expense
         FROM transactions
        WHERE date BETWEEN $1 AND $2 AND ($3::int IS NULL OR store_id = $3)
        GROUP BY date
     ),
     fc AS (
       SELECT date, SUM(share) AS fixed_cost,
              SUM(share) FILTER (WHERE period = 'percent_of_sales') AS sales_linked
         FROM (${FIXED_COST_SHARES}) shares GROUP BY date
     )
     SELECT to_char(days.date, 'YYYY-MM-DD') AS date,
            COALESCE(tx.income, 0)::text AS income,
            COALESCE(tx.expense, 0)::text AS expense,
            COALESCE(fc.fixed_cost, 0)::text AS "fixedCost",
            COALESCE(fc.sales_linked, 0)::text AS "salesLinkedCost"
       FROM days
       LEFT JOIN tx ON tx.date = days.date
       LEFT JOIN fc ON fc.date = days.date
      ORDER BY days.date`,
    [from, to, storeId ?? null],
  );
  return rows;
}

export interface CategoryRow {
  categoryId: number;
  name: string;
  kind: Kind;
  parentId: number | null;
  recorded: string;
  fixedCost: string;
}

/** Totals per category: recorded transactions plus spread-out fixed costs. */
export async function byCategory({ storeId, from, to }: ReportFilter): Promise<CategoryRow[]> {
  const { rows } = await pool.query<CategoryRow>(
    `WITH tx AS (
       SELECT category_id, SUM(amount) AS recorded
         FROM transactions
        WHERE date BETWEEN $1 AND $2 AND ($3::int IS NULL OR store_id = $3)
        GROUP BY category_id
     ),
     fc AS (
       SELECT category_id, SUM(share) AS fixed_cost
         FROM (${FIXED_COST_SHARES}) shares
        GROUP BY category_id
     )
     SELECT c.id AS "categoryId", c.name, c.kind, c.parent_id AS "parentId",
            COALESCE(tx.recorded, 0)::text AS recorded,
            COALESCE(fc.fixed_cost, 0)::text AS "fixedCost"
       FROM categories c
       LEFT JOIN tx ON tx.category_id = c.id
       LEFT JOIN fc ON fc.category_id = c.id
      WHERE tx.recorded IS NOT NULL OR fc.fixed_cost IS NOT NULL
      ORDER BY c.kind DESC, COALESCE(tx.recorded, 0) + COALESCE(fc.fixed_cost, 0) DESC`,
    [from, to, storeId ?? null],
  );
  return rows;
}
