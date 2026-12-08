import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { HttpError } from "../helpers/httpError";

function pgCode(err: unknown): string | undefined {
  return typeof err === "object" && err !== null && "code" in err && typeof err.code === "string"
    ? err.code
    : undefined;
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({ error: "Invalid request", issues: err.issues });
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ ...err.details, error: err.message });
    return;
  }
  // Malformed JSON body from express.json().
  if (typeof err === "object" && err !== null && "type" in err && err.type === "entity.parse.failed") {
    res.status(400).json({ error: "Invalid JSON" });
    return;
  }
  const code = pgCode(err);
  if (code === "23503" || code === "23514") {
    res.status(400).json({ error: "Invalid reference or value" });
    return;
  }
  if (code === "23505") {
    res.status(409).json({ error: "Already exists" });
    return;
  }
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
};
