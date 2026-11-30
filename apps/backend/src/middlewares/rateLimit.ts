import type { RequestHandler } from "express";
import { HttpError } from "../helpers/httpError";
import { clientIp } from "../helpers/clientIp";

// Small in-memory limiter for login attempts: enough for a single-server family app.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const attempts = new Map<string, { count: number; resetAt: number }>();

export const loginRateLimit: RequestHandler = (req, _res, next) => {
  const key = clientIp(req);
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else if (++entry.count > MAX_ATTEMPTS) {
    throw new HttpError(429, "Too many login attempts, try again later");
  }
  if (attempts.size > 10_000) {
    for (const [k, v] of attempts) if (v.resetAt <= now) attempts.delete(k);
  }
  next();
};
