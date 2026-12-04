import { pool } from "../configs/db";

export interface Store {
  id: number;
  name: string;
  note: string | null;
  isActive: boolean;
  /** Weekdays the store normally opens: 0 = Sunday … 6 = Saturday. */
  openWeekdays: number[];
}

const COLUMNS = `id, name, note, is_active AS "isActive", open_weekdays AS "openWeekdays"`;

export async function list(includeInactive: boolean): Promise<Store[]> {
  const { rows } = await pool.query<Store>(
    `SELECT ${COLUMNS} FROM stores WHERE $1 OR is_active ORDER BY is_active DESC, id`,
    [includeInactive],
  );
  return rows;
}

export async function findById(id: number): Promise<Store | null> {
  const { rows } = await pool.query<Store>(`SELECT ${COLUMNS} FROM stores WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

export async function create(name: string, note: string | null): Promise<Store> {
  const { rows } = await pool.query<Store>(
    `INSERT INTO stores (name, note) VALUES ($1, $2) RETURNING ${COLUMNS}`,
    [name, note],
  );
  return rows[0]!;
}

export async function update(
  id: number,
  fields: { name?: string; note?: string | null; isActive?: boolean; openWeekdays?: number[] },
): Promise<Store | null> {
  const { rows } = await pool.query<Store>(
    `UPDATE stores
        SET name = COALESCE($2, name),
            note = CASE WHEN $3::boolean THEN $4 ELSE note END,
            is_active = COALESCE($5, is_active),
            open_weekdays = COALESCE($6::smallint[], open_weekdays)
      WHERE id = $1
      RETURNING ${COLUMNS}`,
    [id, fields.name ?? null, fields.note !== undefined, fields.note ?? null, fields.isActive ?? null, fields.openWeekdays ?? null],
  );
  return rows[0] ?? null;
}
