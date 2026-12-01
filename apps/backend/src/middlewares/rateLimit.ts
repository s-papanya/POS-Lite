import type { RequestHandler } from "express";
import { HttpError } from "../helpers/httpError";
import { clientIp } from "../helpers/clientIp";

// Small in-memory limiter for password attempts: enough for a family app. Only failed attempts
// (HTTP 400/401) count, so people sharing one network are not locked out by normal logins, and a
// successful attempt clears the count for that address.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 10;
const failures = new Map<string, { count: number; resetAt: number }>();

export const loginRateLimit: RequestHandler = (req, res, next) => {
  const key = clientIp(req);
  const now = Date.now();
  const entry = failures.get(key);
  if (entry && entry.resetAt > now && entry.count >= MAX_FAILURES) {
    throw new HttpError(429, "Too many login attempts, try again later");
  }

  res.on("finish", () => {
    if (res.statusCode === 400 || res.statusCode === 401) {
      const current = failures.get(key);
      if (!current || current.resetAt <= Date.now()) {
        failures.set(key, { count: 1, resetAt: Date.now() + WINDOW_MS });
      } else {
        current.count += 1;
      }
    } else if (res.statusCode < 400) {
      failures.delete(key);
    }
  });

  if (failures.size > 10_000) {
    for (const [k, v] of failures) if (v.resetAt <= now) failures.delete(k);
  }
  next();
};
