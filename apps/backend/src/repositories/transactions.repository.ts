import { pool } from "../configs/db";
import { CATEGORY_PATH_SQL, type Kind } from "./categories.repository";

export interface TransactionDetails {
  quantity: string | null;
  unit: string | null;
  unitPrice: string | null;
  supplier: string | null;
  channel: string | null;
  customerCount: number | null;
  paymentMethod: string | null;
}

export interface Transaction extends TransactionDetails {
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
  createdByName: string | null;
  updatedAt: Date | null;
  updatedByName: string | null;
}

export interface TransactionInput extends TransactionDetails {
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
         t.quantity::float8::text AS quantity, t.unit, t.unit_price AS "unitPrice", t.supplier,
         t.channel, t.customer_count AS "customerCount", t.payment_method AS "paymentMethod",
         t.created_at AS "createdAt", cu.display_name AS "createdByName",
         t.updated_at AS "updatedAt", uu.display_name AS "updatedByName"
    FROM transactions t
    JOIN stores s ON s.id = t.store_id
    JOIN categories c ON c.id = t.category_id
    LEFT JOIN categories p ON p.id = c.parent_id
    LEFT JOIN users cu ON cu.id = t.created_by
    LEFT JOIN users uu ON uu.id = t.updated_by`;

export interface TransactionFilter {
  storeId?: number;
  from: string;
  to: string;
  /** Search words; each must appear in one of the text fields (or equal the amount). */
  q?: string;
  kind?: Kind;
  /** A main category also matches its subcategories. */
  categoryId?: number;
  paymentMethod?: string;
}

/** Everything a search word can match, joined into one string per entry. */
const SEARCH_TEXT = `concat_ws(' ', t.note, c.name, p.name, t.supplier, t.channel, t.unit, s.name, cu.display_name)`;

/** Escapes LIKE wildcards (\ % _) so the user's text is matched literally. */
const likePattern = (word: string) => `%${word.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;

const MONEY_WORD = /^\d{1,10}(\.\d{1,2})?$/;

export async function list(filter: TransactionFilter): Promise<Transaction[]> {
  const params: unknown[] = [filter.from, filter.to];
  const param = (value: unknown) => `$${params.push(value)}`;
  const where = ["t.date BETWEEN $1 AND $2"];

  if (filter.storeId) where.push(`t.store_id = ${param(filter.storeId)}`);
  if (filter.kind) where.push(`t.kind = ${param(filter.kind)}`);
  if (filter.paymentMethod) where.push(`t.payment_method = ${param(filter.paymentMethod)}`);
  if (filter.categoryId) {
    const id = param(filter.categoryId);
    where.push(`(t.category_id = ${id} OR c.parent_id = ${id})`);
  }
  // At most 5 words, each matching somewhere. A number ("1,500" or "1500") also matches the amount.
  for (const word of (filter.q ?? "").split(/\s+/).filter(Boolean).slice(0, 5)) {
    const text = `${SEARCH_TEXT} ILIKE ${param(likePattern(word))}`;
    const amount = word.replace(/,/g, "");
    where.push(MONEY_WORD.test(amount) ? `(${text} OR t.amount = ${param(amount)})` : text);
  }

  const { rows } = await pool.query<Transaction>(
    `${SELECT}
      WHERE ${where.join(" AND ")}
      ORDER BY t.date DESC, t.id DESC`,
    params,
  );
  return rows;
}

export async function findById(id: number): Promise<Transaction | null> {
  const { rows } = await pool.query<Transaction>(`${SELECT} WHERE t.id = $1`, [id]);
  return rows[0] ?? null;
}

const values = (i: TransactionInput) => [
  i.storeId, i.date, i.kind, i.categoryId, i.amount, i.note,
  i.quantity, i.unit, i.unitPrice, i.supplier, i.channel, i.customerCount, i.paymentMethod,
];

const INSERT = `
  INSERT INTO transactions (store_id, date, kind, category_id, amount, note, quantity, unit,
                            unit_price, supplier, channel, customer_count, payment_method,
                            created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING id`;

export async function create(input: TransactionInput, userId: number): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(INSERT, [...values(input), userId]);
  return rows[0]!.id;
}

/** Inserts several entries in one database transaction: all are saved or none. Returns ids in order. */
export async function createMany(inputs: TransactionInput[], userId: number): Promise<number[]> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const ids: number[] = [];
    for (const input of inputs) {
      const { rows } = await client.query<{ id: number }>(INSERT, [...values(input), userId]);
      ids.push(rows[0]!.id);
    }
    await client.query("COMMIT");
    return ids;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function update(id: number, input: TransactionInput, userId: number): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE transactions
        SET store_id = $1, date = $2, kind = $3, category_id = $4, amount = $5, note = $6,
            quantity = $7, unit = $8, unit_price = $9, supplier = $10, channel = $11,
            customer_count = $12, payment_method = $13, updated_by = $14, updated_at = now()
      WHERE id = $15`,
    [...values(input), userId, id],
  );
  return rowCount === 1;
}

export async function remove(id: number): Promise<boolean> {
  const { rowCount } = await pool.query(`DELETE FROM transactions WHERE id = $1`, [id]);
  return rowCount === 1;
}

/** What an entry about to be saved is compared on to find possible duplicates. */
export interface DuplicateKey {
  storeId: number;
  date: string;
  categoryId: number;
  amount: string;
}

/**
 * Saved entries that look like one of `keys`: same store, date and amount, and the same category or
 * one is the other's parent (หมู from a typed message vs วัตถุดิบ picked by hand). Different
 * subcategories (หมู 500 vs ไก่ 500) do not match.
 */
export async function findSimilar(keys: DuplicateKey[]): Promise<Transaction[]> {
  if (keys.length === 0) return [];
  const { rows } = await pool.query<Transaction>(
    `${SELECT}
      WHERE EXISTS (
        SELECT 1
          FROM unnest($1::int[], $2::date[], $3::int[], $4::numeric[]) AS k(store_id, date, category_id, amount)
          JOIN categories kc ON kc.id = k.category_id
         WHERE k.store_id = t.store_id AND k.date = t.date AND k.amount = t.amount
           AND (k.category_id = t.category_id OR kc.parent_id = t.category_id OR c.parent_id = k.category_id))
      ORDER BY t.date, t.id`,
    [keys.map((k) => k.storeId), keys.map((k) => k.date), keys.map((k) => k.categoryId), keys.map((k) => k.amount)],
  );
  return rows;
}

/** Recently used free-text values, for suggestions in the entry form. */
export async function suggestions(): Promise<{ suppliers: string[]; units: string[]; channels: string[] }> {
  const recent = async (column: string) => {
    const { rows } = await pool.query<{ v: string }>(
      `SELECT ${column} AS v FROM transactions WHERE ${column} IS NOT NULL
        GROUP BY ${column} ORDER BY MAX(id) DESC LIMIT 30`,
    );
    return rows.map((r) => r.v);
  };
  const [suppliers, units, channels] = await Promise.all([
    recent("supplier"),
    recent("unit"),
    recent("channel"),
  ]);
  return { suppliers, units, channels };
}
