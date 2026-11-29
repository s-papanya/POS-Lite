import { pool } from "../configs/db";

export type Period = "daily" | "monthly";

export interface FixedCost {
  id: number;
  storeId: number;
  storeName: string;
  categoryId: number;
  categoryName: string;
  name: string;
  amount: string;
  period: Period;
  startDate: string;
  endDate: string | null;
}

export interface FixedCostInput {
  storeId: number;
  categoryId: number;
  name: string;
  amount: string;
  period: Period;
  startDate: string;
  endDate: string | null;
}

const SELECT = `
  SELECT f.id, f.store_id AS "storeId", s.name AS "storeName",
         f.category_id AS "categoryId", c.name AS "categoryName",
         f.name, f.amount, f.period, f.start_date AS "startDate", f.end_date AS "endDate"
    FROM fixed_costs f
    JOIN stores s ON s.id = f.store_id
    JOIN categories c ON c.id = f.category_id`;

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
    `INSERT INTO fixed_costs (store_id, category_id, name, amount, period, start_date, end_date)
          VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [input.storeId, input.categoryId, input.name, input.amount, input.period, input.startDate, input.endDate],
  );
  return rows[0]!.id;
}

export async function update(id: number, input: FixedCostInput): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE fixed_costs
        SET store_id = $2, category_id = $3, name = $4, amount = $5, period = $6,
            start_date = $7, end_date = $8
      WHERE id = $1`,
    [id, input.storeId, input.categoryId, input.name, input.amount, input.period, input.startDate, input.endDate],
  );
  return rowCount === 1;
}

export async function remove(id: number): Promise<boolean> {
  const { rowCount } = await pool.query(`DELETE FROM fixed_costs WHERE id = $1`, [id]);
  return rowCount === 1;
}
