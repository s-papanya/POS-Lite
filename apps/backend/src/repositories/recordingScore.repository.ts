import { pool } from "../configs/db";

/** Marks that the "forgot to record" reminder was sent for these stores on `date` (idempotent). */
export async function markReminded(storeIds: number[], date: string): Promise<void> {
  if (storeIds.length === 0) return;
  await pool.query(
    `INSERT INTO recording_reminders (store_id, date)
     SELECT id, $2 FROM unnest($1::int[]) AS id
     ON CONFLICT (store_id, date) DO NOTHING`,
    [storeIds, date],
  );
}

/**
 * Resolves the open reminder for `storeId`/`date`, if there is one, and returns true. Safe to call
 * for every income entry: a store with no reminder for that date, or one already resolved, is a
 * no-op, so only the entry that first catches it up counts.
 */
export async function resolveReminder(storeId: number, date: string): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE recording_reminders SET resolved_at = now()
      WHERE store_id = $1 AND date = $2 AND resolved_at IS NULL`,
    [storeId, date],
  );
  return rowCount === 1;
}

/** +1 to `userId`'s on-time count for `month` ("YYYY-MM"); returns the new total. */
export async function incrementScore(userId: number, month: string): Promise<number> {
  const { rows } = await pool.query<{ count: number }>(
    `INSERT INTO on_time_scores (user_id, month, count) VALUES ($1, $2, 1)
     ON CONFLICT (user_id, month) DO UPDATE SET count = on_time_scores.count + 1
     RETURNING count`,
    [userId, month],
  );
  return rows[0]!.count;
}

/** Every user's on-time count for `month`; a user with none is simply absent. */
export async function scoresForMonth(month: string): Promise<Map<number, number>> {
  const { rows } = await pool.query<{ userId: number; count: number }>(
    `SELECT user_id AS "userId", count FROM on_time_scores WHERE month = $1`,
    [month],
  );
  return new Map(rows.map((r) => [r.userId, r.count]));
}
