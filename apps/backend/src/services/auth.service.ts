import { createHash, randomBytes } from "node:crypto";
import * as authRepository from "../repositories/auth.repository";
import { hashPassword, verifyPassword } from "../helpers/password";
import { HttpError } from "../helpers/httpError";

export const SESSION_DAYS = 30;
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;
// Sessions are slid forward when less than this much time remains, so daily users stay logged in.
const RENEW_BELOW_MS = SESSION_MS / 2;

export interface AuthUser {
  id: number;
  username: string;
  displayName: string;
}

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

// Used so a login with an unknown username takes as long as one with a wrong password.
const dummyHash = hashPassword("dummy-password-for-timing");

export async function login(username: string, password: string) {
  const user = await authRepository.findUserByUsername(username);
  const ok = await verifyPassword(password, user?.passwordHash ?? (await dummyHash));
  if (!user || !ok) throw new HttpError(401, "Invalid username or password");

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_MS);
  await authRepository.createSession(hashToken(token), user.id, expiresAt);
  // Opportunistic cleanup; failures here must not block a login.
  authRepository.deleteExpiredSessions().catch(() => {});

  const authUser: AuthUser = { id: user.id, username: user.username, displayName: user.displayName };
  return { token, expiresAt, user: authUser };
}

/** Resolves a session token. Returns a new expiry when the session was extended. */
export async function authenticate(token: string) {
  const tokenHash = hashToken(token);
  const session = await authRepository.findSessionUser(tokenHash);
  if (!session) return null;

  let renewedUntil: Date | null = null;
  if (session.expiresAt.getTime() - Date.now() < RENEW_BELOW_MS) {
    renewedUntil = new Date(Date.now() + SESSION_MS);
    await authRepository.extendSession(tokenHash, renewedUntil);
  }
  const user: AuthUser = { id: session.id, username: session.username, displayName: session.displayName };
  return { user, renewedUntil };
}

export async function logout(token: string) {
  await authRepository.deleteSession(hashToken(token));
}

export async function createOrResetUser(username: string, password: string, displayName: string) {
  // Usernames are stored lowercase so login is case-insensitive.
  const result = await authRepository.upsertUser(
    username.trim().toLowerCase(),
    await hashPassword(password),
    displayName,
  );
  if (!result.created) await authRepository.deleteSessionsForUser(result.id);
  return result;
}
