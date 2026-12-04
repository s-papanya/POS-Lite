import { pool } from "../configs/db";

export interface StoreClosure {
  id: number;
  storeId: number;
  storeName: string;
  startDate: string;
  endDate: string;
  note: string | null;
  createdByName: string | null;
  createdAt: Date;
}

const SELECT = `
  SELECT c.id, c.store_id AS "storeId", s.name AS "storeName", c.start_date AS "startDate",
         c.end_date AS "endDate", c.note, u.display_name AS "createdByName", c.created_at AS "createdAt"
    FROM store_closures c
    JOIN stores s ON s.id = c.store_id
    LEFT JOIN users u ON u.id = c.created_by`;

/** Closures that overlap `from`..`to`, earliest first. */
export async function list(filter: { from: string; to: string; storeId?: number }): Promise<StoreClosure[]> {
  const { rows } = await pool.query<StoreClosure>(
    `${SELECT}
      WHERE c.start_date <= $2 AND c.end_date >= $1 AND ($3::int IS NULL OR c.store_id = $3)
      ORDER BY c.start_date, s.name, c.id`,
    [filter.from, filter.to, filter.storeId ?? null],
  );
  return rows;
}

export async function findById(id: number): Promise<StoreClosure | null> {
  const { rows } = await pool.query<StoreClosure>(`${SELECT} WHERE c.id = $1`, [id]);
  return rows[0] ?? null;
}

export async function create(
  input: { storeId: number; startDate: string; endDate: string; note: string | null },
  userId: number,
): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO store_closures (store_id, start_date, end_date, note, created_by)
          VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [input.storeId, input.startDate, input.endDate, input.note, userId],
  );
  return rows[0]!.id;
}

export async function remove(id: number): Promise<boolean> {
  const { rowCount } = await pool.query(`DELETE FROM store_closures WHERE id = $1`, [id]);
  return rowCount === 1;
}

/** Ids of stores with a closure covering `date`. */
export async function closedOn(date: string): Promise<Set<number>> {
  const { rows } = await pool.query<{ storeId: number }>(
    `SELECT DISTINCT store_id AS "storeId" FROM store_closures WHERE $1 BETWEEN start_date AND end_date`,
    [date],
  );
  return new Set(rows.map((r) => r.storeId));
}
