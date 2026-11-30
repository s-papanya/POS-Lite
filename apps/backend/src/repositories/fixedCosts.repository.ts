import { pool } from "../configs/db";
import { CATEGORY_PATH_SQL } from "./categories.repository";

export type Period = "daily" | "monthly" | "percent_of_sales";

export interface FixedCost {
  id: number;
  storeId: number;
  storeName: string;
  categoryId: number;
  categoryName: string;
  name: string;
  period: Period;
  /** Baht per day or per month; null for percent_of_sales. */
  amount: string | null;
  /** Percent of the day's sales; only for percent_of_sales. */
  rate: string | null;
  /** Daily costs only: count only on days the store has income. */
  openDaysOnly: boolean;
  startDate: string;
  endDate: string | null;
}

export interface FixedCostInput {
  storeId: number;
  categoryId: number;
  name: string;
  period: Period;
  amount: string | null;
  rate: string | null;
  openDaysOnly: boolean;
  startDate: string;
  endDate: string | null;
}

const SELECT = `
  SELECT f.id, f.store_id AS "storeId", s.name AS "storeName",
         f.category_id AS "categoryId", ${CATEGORY_PATH_SQL} AS "categoryName",
         f.name, f.period, f.amount, f.rate, f.open_days_only AS "openDaysOnly",
         f.start_date AS "startDate", f.end_date AS "endDate"
    FROM fixed_costs f
    JOIN stores s ON s.id = f.store_id
    JOIN categories c ON c.id = f.category_id
    LEFT JOIN categories p ON p.id = c.parent_id`;

const values = (input: FixedCostInput) => [
  input.storeId,
  input.categoryId,
  input.name,
  input.period,
  input.amount,
  input.rate,
  input.openDaysOnly,
  input.startDate,
  input.endDate,
];

export async function list(storeId?: number): Promise<FixedCost[]> {
  const { rows } = await pool.query<FixedCost>(
    `${SELECT} WHERE ($1::int IS NULL OR f.store_id = $1)
      ORDER BY (f.end_date IS NULL OR f.end_date >= CURRENT_DATE) DESC, f.store_id, f.id`,
    [storeId ?? null],
  );
  return rows;
}

export async function findById(id: number): Promise<FixedCost | null> {
  const { rows } = await pool.query<FixedCost>(`${SELECT} WHERE f.id = $1`, [id]);
  return rows[0] ?? null;
}

export async function create(input: FixedCostInput): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO fixed_costs
       (store_id, category_id, name, period, amount, rate, open_days_only, start_date, end_date)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
    values(input),
  );
  return rows[0]!.id;
}

export async function update(id: number, input: FixedCostInput): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE fixed_costs
        SET store_id = $2, category_id = $3, name = $4, period = $5, amount = $6, rate = $7,
            open_days_only = $8, start_date = $9, end_date = $10
      WHERE id = $1`,
    [id, ...values(input)],
  );
  return rowCount === 1;
}

export async function remove(id: number): Promise<boolean> {
  const { rowCount } = await pool.query(`DELETE FROM fixed_costs WHERE id = $1`, [id]);
  return rowCount === 1;
}
