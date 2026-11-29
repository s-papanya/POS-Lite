import { createHash, randomBytes } from "node:crypto";
import * as authRepository from "../repositories/auth.repository";
import * as usersRepository from "../repositories/users.repository";
import type { Role } from "../repositories/auth.repository";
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
  role: Role;
}

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

// Used so a login with an unknown username takes as long as one with a wrong password.
const dummyHash = hashPassword("dummy-password-for-timing");

export async function login(username: string, password: string) {
  const user = await authRepository.findActiveUserByUsername(username);
  const ok = await verifyPassword(password, user?.passwordHash ?? (await dummyHash));
  if (!user || !ok) throw new HttpError(401, "Invalid username or password");

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_MS);
  await authRepository.createSession(hashToken(token), user.id, expiresAt);
  // Opportunistic cleanup; failures here must not block a login.
  authRepository.deleteExpiredSessions().catch(() => {});

  const authUser: AuthUser = {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role,
  };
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
  const user: AuthUser = {
    id: session.id,
    username: session.username,
    displayName: session.displayName,
    role: session.role,
  };
  return { user, renewedUntil };
}

export async function logout(token: string) {
  await authRepository.deleteSession(hashToken(token));
}

/** Changes the user's own password and signs out their other sessions. */
export async function changePassword(
  userId: number,
  currentToken: string,
  currentPassword: string,
  newPassword: string,
) {
  const stored = await authRepository.findPasswordHash(userId);
  if (!stored || !(await verifyPassword(currentPassword, stored))) {
    throw new HttpError(400, "Current password is incorrect");
  }
  await usersRepository.update(userId, { passwordHash: await hashPassword(newPassword) });
  await authRepository.deleteSessionsForUser(userId, hashToken(currentToken));
}
