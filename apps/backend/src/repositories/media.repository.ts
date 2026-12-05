import { pool } from "../configs/db";

export interface MediaRow {
  id: string;
  kind: "image" | "video";
  key: string;
  contentType: string;
  sizeBytes: number;
}

const COLUMNS = `id, kind, storage_key AS key, content_type AS "contentType", size_bytes AS "sizeBytes"`;

/** Every column that can point at a media row. The clean-up keeps a file while any of them does. */
const REFERENCES = [
  ["ingredients", "photo_id"],
  ["recipes", "photo_id"],
  ["recipes", "video_id"],
  ["recipe_steps", "photo_id"],
] as const;

export async function create(row: MediaRow & { createdBy: number }): Promise<void> {
  await pool.query(
    `INSERT INTO media (id, kind, storage_key, content_type, size_bytes, created_by) VALUES ($1, $2, $3, $4, $5, $6)`,
    [row.id, row.kind, row.key, row.contentType, row.sizeBytes, row.createdBy],
  );
}

export async function find(id: string): Promise<MediaRow | null> {
  const { rows } = await pool.query<MediaRow>(`SELECT ${COLUMNS} FROM media WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

/** Files nothing refers to that were uploaded before `before` (an upload in progress is left alone). */
export async function listUnreferenced(before: Date, limit = 100): Promise<MediaRow[]> {
  const unused = REFERENCES.map(([table, column]) => `NOT EXISTS (SELECT 1 FROM ${table} t WHERE t.${column} = m.id)`);
  const { rows } = await pool.query<MediaRow>(
    `SELECT ${COLUMNS} FROM media m WHERE m.created_at < $1 AND ${unused.join(" AND ")} ORDER BY m.created_at LIMIT $2`,
    [before, limit],
  );
  return rows;
}

export async function remove(id: string): Promise<void> {
  await pool.query(`DELETE FROM media WHERE id = $1`, [id]);
}
