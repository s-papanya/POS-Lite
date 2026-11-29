import { pool } from "../configs/db";
import { CATEGORY_PATH_SQL, type Kind } from "./categories.repository";

export interface Transaction {
  id: number;
  storeId: number;
  storeName: string;
  date: string;
  kind: Kind;
  categoryId: number;
  categoryName: string;
  amount: string;
  note: string | null;
  createdAt: Date;
}

export interface TransactionInput {
  storeId: number;
  date: string;
  kind: Kind;
  categoryId: number;
  amount: string;
  note: string | null;
}

const SELECT = `
  SELECT t.id, t.store_id AS "storeId", s.name AS "storeName", t.date, t.kind,
         t.category_id AS "categoryId", ${CATEGORY_PATH_SQL} AS "categoryName", t.amount, t.note,
         t.created_at AS "createdAt"
    FROM transactions t
    JOIN stores s ON s.id = t.store_id
    JOIN categories c ON c.id = t.category_id
    LEFT JOIN categories p ON p.id = c.parent_id`;

export async function list(filter: {
  storeId?: number;
  from: string;
  to: string;
}): Promise<Transaction[]> {
  const { rows } = await pool.query<Transaction>(
    `${SELECT}
      WHERE t.date BETWEEN $1 AND $2 AND ($3::int IS NULL OR t.store_id = $3)
      ORDER BY t.date DESC, t.id DESC`,
    [filter.from, filter.to, filter.storeId ?? null],
  );
  return rows;
}

export async function findById(id: number): Promise<Transaction | null> {
  const { rows } = await pool.query<Transaction>(`${SELECT} WHERE t.id = $1`, [id]);
  return rows[0] ?? null;
}

export async function create(input: TransactionInput, userId: number): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO transactions (store_id, date, kind, category_id, amount, note, created_by)
          VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [input.storeId, input.date, input.kind, input.categoryId, input.amount, input.note, userId],
  );
  return rows[0]!.id;
}

export async function update(id: number, input: TransactionInput): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE transactions
        SET store_id = $2, date = $3, kind = $4, category_id = $5, amount = $6, note = $7
      WHERE id = $1`,
    [id, input.storeId, input.date, input.kind, input.categoryId, input.amount, input.note],
  );
  return rowCount === 1;
}

export async function remove(id: number): Promise<boolean> {
  const { rowCount } = await pool.query(`DELETE FROM transactions WHERE id = $1`, [id]);
  return rowCount === 1;
}
