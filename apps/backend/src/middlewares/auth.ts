import type { CookieOptions, RequestHandler, Response } from "express";
import { env } from "../configs/env";
import { HttpError } from "../helpers/httpError";
import * as authService from "../services/auth.service";
import type { AuthUser } from "../services/auth.service";

export const SESSION_COOKIE = "pos_session";

const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: env.isProduction,
  path: "/",
};

export function setSessionCookie(res: Response, token: string, expiresAt: Date) {
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions, expires: expiresAt });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(SESSION_COOKIE, cookieOptions);
}

export function getSessionToken(cookies: unknown): string | undefined {
  const value = (cookies as Record<string, unknown> | undefined)?.[SESSION_COOKIE];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export const requireAuth: RequestHandler = async (req, res, next) => {
  const token = getSessionToken(req.cookies);
  const result = token ? await authService.authenticate(token) : null;
  if (!token || !result) {
    if (token) clearSessionCookie(res);
    throw new HttpError(401, "Not logged in");
  }
  if (result.renewedUntil) setSessionCookie(res, token, result.renewedUntil);
  res.locals.user = result.user;
  next();
};

/** Must run after requireAuth. */
export const requireAdmin: RequestHandler = (_req, res, next) => {
  if (currentUser(res).role !== "admin") throw new HttpError(403, "Admin only");
  next();
};

/** The logged-in user. Only valid in handlers mounted after requireAuth. */
export function currentUser(res: Response): AuthUser {
  return res.locals.user as AuthUser;
}
