import { pool } from "../configs/db";

export type Role = "admin" | "member";

export interface UserRow {
  id: number;
  username: string;
  displayName: string;
  role: Role;
  passwordHash: string;
}

export interface SessionUser {
  id: number;
  username: string;
  displayName: string;
  role: Role;
  expiresAt: Date;
}

/** Active users only: a deactivated account cannot log in. */
export async function findActiveUserByUsername(username: string): Promise<UserRow | null> {
  const { rows } = await pool.query<UserRow>(
    `SELECT id, username, display_name AS "displayName", role, password_hash AS "passwordHash"
       FROM users WHERE lower(username) = lower($1) AND is_active`,
    [username],
  );
  return rows[0] ?? null;
}

export async function findPasswordHash(userId: number): Promise<string | null> {
  const { rows } = await pool.query<{ passwordHash: string }>(
    `SELECT password_hash AS "passwordHash" FROM users WHERE id = $1`,
    [userId],
  );
  return rows[0]?.passwordHash ?? null;
}

export async function deleteSessionsForUser(userId: number, exceptTokenHash?: string) {
  await pool.query(`DELETE FROM sessions WHERE user_id = $1 AND token_hash IS DISTINCT FROM $2`, [
    userId,
    exceptTokenHash ?? null,
  ]);
}

export async function createSession(tokenHash: string, userId: number, expiresAt: Date) {
  await pool.query(
    `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)`,
    [tokenHash, userId, expiresAt],
  );
}

export async function findSessionUser(tokenHash: string): Promise<SessionUser | null> {
  const { rows } = await pool.query<SessionUser>(
    `SELECT u.id, u.username, u.display_name AS "displayName", u.role, s.expires_at AS "expiresAt"
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now() AND u.is_active`,
    [tokenHash],
  );
  return rows[0] ?? null;
}

export async function extendSession(tokenHash: string, expiresAt: Date) {
  await pool.query(`UPDATE sessions SET expires_at = $2 WHERE token_hash = $1`, [
    tokenHash,
    expiresAt,
  ]);
}

export async function deleteSession(tokenHash: string) {
  await pool.query(`DELETE FROM sessions WHERE token_hash = $1`, [tokenHash]);
}

export async function deleteExpiredSessions() {
  await pool.query(`DELETE FROM sessions WHERE expires_at <= now()`);
}
