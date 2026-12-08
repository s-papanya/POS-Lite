import * as usersRepository from "../repositories/users.repository";
import * as authRepository from "../repositories/auth.repository";
import type { Role } from "../repositories/auth.repository";
import * as recordingScoreService from "./recordingScore.service";
import { hashPassword } from "../helpers/password";
import { HttpError, notFound } from "../helpers/httpError";

/** Each user, with `onTimeCount`: how many times they caught up a reminded store this month. */
export async function list() {
  const [users, scores] = await Promise.all([usersRepository.list(), recordingScoreService.scoresForMonth(recordingScoreService.currentMonth())]);
  return users.map((u) => ({ ...u, onTimeCount: scores.get(u.id) ?? 0 }));
}

const normalizeUsername = (username: string) => username.trim().toLowerCase();

export async function create(input: { username: string; password: string; displayName: string; role: Role }) {
  return usersRepository.create({
    username: normalizeUsername(input.username),
    passwordHash: await hashPassword(input.password),
    displayName: input.displayName,
    role: input.role,
  });
}

export async function update(
  actingUserId: number,
  id: number,
  fields: { displayName?: string; role?: Role; isActive?: boolean; password?: string },
) {
  // Prevent an admin from locking themselves out.
  if (id === actingUserId && (fields.role === "member" || fields.isActive === false)) {
    throw new HttpError(400, "You cannot remove your own admin access");
  }
  const user = await usersRepository.update(id, {
    displayName: fields.displayName,
    role: fields.role,
    isActive: fields.isActive,
    passwordHash: fields.password ? await hashPassword(fields.password) : undefined,
  });
  if (!user) throw notFound("User");
  // A new password or a deactivated account signs the user out everywhere.
  if (fields.password || fields.isActive === false) await authRepository.deleteSessionsForUser(id);
  return user;
}

/** CLI: create a user, or reset an existing one (signs them out everywhere). */
export async function createOrReset(username: string, password: string, displayName: string, role: Role) {
  const result = await usersRepository.upsert({
    username: normalizeUsername(username),
    passwordHash: await hashPassword(password),
    displayName,
    role,
  });
  if (!result.created) await authRepository.deleteSessionsForUser(result.id);
  return result;
}

export async function requireUser(id: number) {
  const user = await usersRepository.findById(id);
  if (!user) throw notFound("User");
  return user;
}
