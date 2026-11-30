import { pool } from "../configs/db";
import type { Role } from "./auth.repository";

export interface User {
  id: number;
  username: string;
  displayName: string;
  role: Role;
  isActive: boolean;
}

const COLUMNS = `id, username, display_name AS "displayName", role, is_active AS "isActive"`;

export async function list(): Promise<User[]> {
  const { rows } = await pool.query<User>(
    `SELECT ${COLUMNS} FROM users ORDER BY is_active DESC, role, id`,
  );
  return rows;
}

export async function findById(id: number): Promise<User | null> {
  const { rows } = await pool.query<User>(`SELECT ${COLUMNS} FROM users WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

export async function create(input: {
  username: string;
  passwordHash: string;
  displayName: string;
  role: Role;
}): Promise<User> {
  const { rows } = await pool.query<User>(
    `INSERT INTO users (username, password_hash, display_name, role)
     VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
    [input.username, input.passwordHash, input.displayName, input.role],
  );
  return rows[0]!;
}

/** Creates the user, or updates password/name/role of an existing one (used by the CLI). */
export async function upsert(input: {
  username: string;
  passwordHash: string;
  displayName: string;
  role: Role;
}) {
  const { rows } = await pool.query<{ id: number; created: boolean }>(
    `INSERT INTO users (username, password_hash, display_name, role)
          VALUES ($1, $2, $3, $4)
     ON CONFLICT (username) DO UPDATE
       SET password_hash = EXCLUDED.password_hash, display_name = EXCLUDED.display_name,
           role = EXCLUDED.role, is_active = TRUE
     RETURNING id, (xmax = 0) AS created`,
    [input.username, input.passwordHash, input.displayName, input.role],
  );
  return rows[0]!;
}

export async function update(
  id: number,
  fields: { displayName?: string; role?: Role; isActive?: boolean; passwordHash?: string },
): Promise<User | null> {
  const { rows } = await pool.query<User>(
    `UPDATE users
        SET display_name = COALESCE($2, display_name),
            role = COALESCE($3, role),
            is_active = COALESCE($4, is_active),
            password_hash = COALESCE($5, password_hash)
      WHERE id = $1
      RETURNING ${COLUMNS}`,
    [id, fields.displayName ?? null, fields.role ?? null, fields.isActive ?? null, fields.passwordHash ?? null],
  );
  return rows[0] ?? null;
}
