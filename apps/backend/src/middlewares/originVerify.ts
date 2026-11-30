import { timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";
import { env } from "../configs/env";
import { HttpError } from "../helpers/httpError";

const HEADER = "x-origin-verify";
const expected = env.originSecret ? Buffer.from(env.originSecret) : null;

/**
 * On AWS the Lambda Function URL is public, so CloudFront adds a secret header to every request
 * it forwards. Requests that reach the function directly (without the header) are rejected.
 * Disabled when ORIGIN_SECRET is not set (local development, Docker).
 */
export const originVerify: RequestHandler = (req, _res, next) => {
  if (!expected) return next();
  const value = req.get(HEADER);
  const actual = value ? Buffer.from(value) : null;
  if (!actual || actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    throw new HttpError(403, "Forbidden");
  }
  next();
};
