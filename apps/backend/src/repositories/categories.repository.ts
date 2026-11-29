import { pool } from "../configs/db";

export type Kind = "income" | "expense";

export interface Category {
  id: number;
  name: string;
  kind: Kind;
  isActive: boolean;
}

const COLUMNS = `id, name, kind, is_active AS "isActive"`;

export async function list(includeInactive: boolean): Promise<Category[]> {
  const { rows } = await pool.query<Category>(
    `SELECT ${COLUMNS} FROM categories WHERE $1 OR is_active ORDER BY kind DESC, id`,
    [includeInactive],
  );
  return rows;
}

export async function findById(id: number): Promise<Category | null> {
  const { rows } = await pool.query<Category>(`SELECT ${COLUMNS} FROM categories WHERE id = $1`, [
    id,
  ]);
  return rows[0] ?? null;
}

export async function create(name: string, kind: Kind): Promise<Category> {
  const { rows } = await pool.query<Category>(
    `INSERT INTO categories (name, kind) VALUES ($1, $2) RETURNING ${COLUMNS}`,
    [name, kind],
  );
  return rows[0]!;
}

export async function update(
  id: number,
  fields: { name?: string; isActive?: boolean },
): Promise<Category | null> {
  const { rows } = await pool.query<Category>(
    `UPDATE categories SET name = COALESCE($2, name), is_active = COALESCE($3, is_active)
      WHERE id = $1 RETURNING ${COLUMNS}`,
    [id, fields.name ?? null, fields.isActive ?? null],
  );
  return rows[0] ?? null;
}
