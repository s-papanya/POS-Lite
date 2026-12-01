import { pool } from "../configs/db";
import { CATEGORY_PATH_SQL, type Kind } from "./categories.repository";

export type ItemStatus = "pending" | "recorded" | "dismissed";

export interface QuickEntryItem {
  id: number;
  quickEntryId: number;
  sourceText: string;
  name: string;
  kind: Kind;
  amount: string | null;
  quantity: string | null;
  unit: string | null;
  categoryId: number | null;
  categoryName: string | null;
  status: ItemStatus;
  transactionId: number | null;
  /** From the message. */
  storeId: number;
  storeName: string;
  date: string;
  message: string;
  createdAt: Date;
  createdByName: string | null;
}

export interface NewItem {
  sourceText: string;
  name: string;
  kind: Kind;
  amount: string | null;
  quantity: string | null;
  unit: string | null;
  categoryId: number | null;
}

const SELECT = `
  SELECT i.id, i.quick_entry_id AS "quickEntryId", i.source_text AS "sourceText", i.name, i.kind,
         i.amount, i.quantity::float8::text AS quantity, i.unit, i.category_id AS "categoryId",
         CASE WHEN c.id IS NULL THEN NULL ELSE ${CATEGORY_PATH_SQL} END AS "categoryName",
         i.status, i.transaction_id AS "transactionId",
         e.store_id AS "storeId", s.name AS "storeName", e.date, e.message,
         e.created_at AS "createdAt", u.display_name AS "createdByName"
    FROM quick_entry_items i
    JOIN quick_entries e ON e.id = i.quick_entry_id
    JOIN stores s ON s.id = e.store_id
    LEFT JOIN categories c ON c.id = i.category_id
    LEFT JOIN categories p ON p.id = c.parent_id
    LEFT JOIN users u ON u.id = e.created_by`;

/** Saves the message and its items (all pending); returns the item ids in order. */
export async function create(
  entry: { storeId: number; date: string; message: string; userId: number },
  items: NewItem[],
): Promise<{ entryId: number; itemIds: number[] }> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{ id: number }>(
      `INSERT INTO quick_entries (store_id, date, message, created_by) VALUES ($1, $2, $3, $4) RETURNING id`,
      [entry.storeId, entry.date, entry.message, entry.userId],
    );
    const entryId = rows[0]!.id;
    const itemIds: number[] = [];
    for (const [position, item] of items.entries()) {
      const { rows: itemRows } = await client.query<{ id: number }>(
        `INSERT INTO quick_entry_items (quick_entry_id, position, source_text, name, kind, amount, quantity,
                                        unit, category_id, status)
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pending') RETURNING id`,
        [entryId, position, item.sourceText, item.name, item.kind, item.amount, item.quantity, item.unit, item.categoryId],
      );
      itemIds.push(itemRows[0]!.id);
    }
    await client.query("COMMIT");
    return { entryId, itemIds };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function findItem(id: number): Promise<QuickEntryItem | null> {
  const { rows } = await pool.query<QuickEntryItem>(`${SELECT} WHERE i.id = $1`, [id]);
  return rows[0] ?? null;
}

export async function listByEntry(entryId: number): Promise<QuickEntryItem[]> {
  const { rows } = await pool.query<QuickEntryItem>(`${SELECT} WHERE i.quick_entry_id = $1 ORDER BY i.position`, [
    entryId,
  ]);
  return rows;
}

export async function listPending(): Promise<QuickEntryItem[]> {
  const { rows } = await pool.query<QuickEntryItem>(
    `${SELECT} WHERE i.status = 'pending' ORDER BY e.date, e.id, i.position`,
  );
  return rows;
}

export async function countPending(): Promise<number> {
  const { rows } = await pool.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM quick_entry_items WHERE status = 'pending'`,
  );
  return rows[0]!.n;
}

/** Claims a pending item so two approvals of the same item cannot both record it. */
export async function claim(id: number): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE quick_entry_items SET status = 'recorded', resolved_at = now() WHERE id = $1 AND status = 'pending'`,
    [id],
  );
  return rowCount === 1;
}

export async function release(id: number): Promise<void> {
  await pool.query(`UPDATE quick_entry_items SET status = 'pending', resolved_at = NULL WHERE id = $1`, [id]);
}

/** Fills in the outcome of an item that was claimed with `claim`. */
export async function finish(id: number, transactionId: number, userId: number | null, item: NewItem): Promise<void> {
  await pool.query(
    `UPDATE quick_entry_items
        SET transaction_id = $2, resolved_by = $3, resolved_at = now(), name = $4, kind = $5, amount = $6,
            quantity = $7, unit = $8, category_id = $9
      WHERE id = $1`,
    [id, transactionId, userId, item.name, item.kind, item.amount, item.quantity, item.unit, item.categoryId],
  );
}

export async function dismiss(id: number, userId: number): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE quick_entry_items SET status = 'dismissed', resolved_by = $2, resolved_at = now()
      WHERE id = $1 AND status = 'pending'`,
    [id, userId],
  );
  return rowCount === 1;
}

// ---- Learned words ----

export interface Keyword {
  id: number;
  keyword: string;
  kind: Kind;
  categoryId: number;
  categoryName: string;
}

export async function listKeywords(): Promise<Keyword[]> {
  const { rows } = await pool.query<Keyword>(
    `SELECT k.id, k.keyword, k.kind, k.category_id AS "categoryId", ${CATEGORY_PATH_SQL} AS "categoryName"
       FROM category_keywords k
       JOIN categories c ON c.id = k.category_id
       LEFT JOIN categories p ON p.id = c.parent_id
      ORDER BY k.kind DESC, k.keyword`,
  );
  return rows;
}

export async function saveKeyword(keyword: string, kind: Kind, categoryId: number, userId: number): Promise<void> {
  await pool.query(
    `INSERT INTO category_keywords (keyword, kind, category_id, created_by) VALUES ($1, $2, $3, $4)
     ON CONFLICT (keyword, kind) DO UPDATE SET category_id = EXCLUDED.category_id,
                                               created_by = EXCLUDED.created_by, created_at = now()`,
    [keyword, kind, categoryId, userId],
  );
}

export async function removeKeyword(id: number): Promise<boolean> {
  const { rowCount } = await pool.query(`DELETE FROM category_keywords WHERE id = $1`, [id]);
  return rowCount === 1;
}
