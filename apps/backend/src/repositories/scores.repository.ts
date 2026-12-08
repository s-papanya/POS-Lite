import { pool } from "../configs/db";

/** Remembers that the reminder reached LINE for these stores on `date` (idempotent). */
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
 * Resolves the open reminder for `storeId`/`date` in `userId`'s name. False when there is none or
 * it was already resolved, so only the first sales entry after a reminder counts.
 */
export async function resolveReminder(storeId: number, date: string, userId: number): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE recording_reminders SET resolved_at = now(), resolved_by = $3
      WHERE store_id = $1 AND date = $2 AND resolved_at IS NULL`,
    [storeId, date, userId],
  );
  return rowCount === 1;
}

/** +1 point for `userId` in `month` ("YYYY-MM"); returns their new total for the month. */
export async function addPoint(userId: number, month: string): Promise<number> {
  const { rows } = await pool.query<{ points: number }>(
    `INSERT INTO user_scores (user_id, month, points) VALUES ($1, $2, 1)
     ON CONFLICT (user_id, month) DO UPDATE SET points = user_scores.points + 1
     RETURNING points`,
    [userId, month],
  );
  return rows[0]!.points;
}

/** Points per user id for `month`; users without points are absent. */
export async function pointsForMonth(month: string): Promise<Map<number, number>> {
  const { rows } = await pool.query<{ userId: number; points: number }>(
    `SELECT user_id AS "userId", points FROM user_scores WHERE month = $1`,
    [month],
  );
  return new Map(rows.map((r) => [r.userId, r.points]));
}
