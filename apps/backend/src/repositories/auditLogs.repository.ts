import { pool } from "../configs/db";

export type AuditAction = "create" | "update" | "delete";
export type AuditEntity = "transaction" | "fixed_cost" | "store" | "category" | "user" | "ingredient" | "recipe" | "line";

export interface AuditEntry {
  userId: number | null;
  userName: string;
  action: AuditAction;
  entity: AuditEntity;
  entityId: number;
  storeId: number | null;
  summary: string;
  before: unknown;
  after: unknown;
}

export interface AuditLog extends AuditEntry {
  id: string;
  storeName: string | null;
  createdAt: Date;
}

export async function insert(e: AuditEntry): Promise<void> {
  await pool.query(
    `INSERT INTO audit_logs (user_id, user_name, action, entity, entity_id, store_id, summary, before, after)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      e.userId,
      e.userName,
      e.action,
      e.entity,
      e.entityId,
      e.storeId,
      e.summary,
      e.before === undefined || e.before === null ? null : JSON.stringify(e.before),
      e.after === undefined || e.after === null ? null : JSON.stringify(e.after),
    ],
  );
}

export interface AuditFilter {
  from: string;
  to: string;
  userId?: number;
  entity?: AuditEntity;
  storeId?: number;
  entityId?: number;
  limit: number;
}

/** Newest first. `from`/`to` are dates in Thailand time (the shops' time zone). */
export async function list(f: AuditFilter): Promise<AuditLog[]> {
  const { rows } = await pool.query<AuditLog>(
    `SELECT a.id::text AS id, a.user_id AS "userId", a.user_name AS "userName", a.action, a.entity,
            a.entity_id AS "entityId", a.store_id AS "storeId", s.name AS "storeName", a.summary,
            a.before, a.after, a.created_at AS "createdAt"
       FROM audit_logs a
       LEFT JOIN stores s ON s.id = a.store_id
      WHERE (a.created_at AT TIME ZONE 'Asia/Bangkok')::date BETWEEN $1 AND $2
        AND ($3::int IS NULL OR a.user_id = $3)
        AND ($4::text IS NULL OR a.entity = $4)
        AND ($5::int IS NULL OR a.store_id = $5)
        AND ($6::int IS NULL OR a.entity_id = $6)
      ORDER BY a.created_at DESC, a.id DESC
      LIMIT $7`,
    [f.from, f.to, f.userId ?? null, f.entity ?? null, f.storeId ?? null, f.entityId ?? null, f.limit],
  );
  return rows;
}
