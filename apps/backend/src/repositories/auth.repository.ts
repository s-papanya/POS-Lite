import { pool } from "../configs/db";

export interface UserRow {
  id: number;
  username: string;
  displayName: string;
  passwordHash: string;
}

export interface SessionUser {
  id: number;
  username: string;
  displayName: string;
  expiresAt: Date;
}

export async function findUserByUsername(username: string): Promise<UserRow | null> {
  const { rows } = await pool.query<UserRow>(
    `SELECT id, username, display_name AS "displayName", password_hash AS "passwordHash"
       FROM users WHERE lower(username) = lower($1)`,
    [username],
  );
  return rows[0] ?? null;
}

export async function upsertUser(username: string, passwordHash: string, displayName: string) {
  const { rows } = await pool.query<{ id: number; created: boolean }>(
    `INSERT INTO users (username, password_hash, display_name)
          VALUES ($1, $2, $3)
     ON CONFLICT (username)
       DO UPDATE SET password_hash = EXCLUDED.password_hash, display_name = EXCLUDED.display_name
     RETURNING id, (xmax = 0) AS created`,
    [username, passwordHash, displayName],
  );
  return rows[0]!;
}

export async function deleteSessionsForUser(userId: number) {
  await pool.query(`DELETE FROM sessions WHERE user_id = $1`, [userId]);
}

export async function createSession(tokenHash: string, userId: number, expiresAt: Date) {
  await pool.query(
    `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)`,
    [tokenHash, userId, expiresAt],
  );
}

export async function findSessionUser(tokenHash: string): Promise<SessionUser | null> {
  const { rows } = await pool.query<SessionUser>(
    `SELECT u.id, u.username, u.display_name AS "displayName", s.expires_at AS "expiresAt"
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now()`,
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
