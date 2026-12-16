import { pool } from "../configs/db";

export interface SalesWindow {
  income: string;
  expense: string;
  /** Days with at least one income entry (the app's meaning of an open day). */
  salesDays: number;
}

/** Recorded income and expenses of one store between `from` and `to` (inclusive). */
export async function salesWindow(storeId: number, from: string, to: string): Promise<SalesWindow> {
  const { rows } = await pool.query<SalesWindow>(
    `SELECT COALESCE(SUM(amount) FILTER (WHERE kind = 'income'), 0)::text AS income,
            COALESCE(SUM(amount) FILTER (WHERE kind = 'expense'), 0)::text AS expense,
            COUNT(DISTINCT date) FILTER (WHERE kind = 'income')::int AS "salesDays"
       FROM transactions
      WHERE store_id = $1 AND date BETWEEN $2 AND $3`,
    [storeId, from, to],
  );
  return rows[0]!;
}
