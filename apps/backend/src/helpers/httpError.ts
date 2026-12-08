export class HttpError extends Error {
  readonly status: number;
  /** Extra fields sent next to `error` in the JSON response (e.g. the entries a duplicate matches). */
  readonly details?: Record<string, unknown>;

  constructor(status: number, message: string, details?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const notFound = (what: string) => new HttpError(404, `${what} not found`);
