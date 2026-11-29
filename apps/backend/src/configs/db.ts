import pg from "pg";
import { env } from "./env";

// Return DATE columns as "YYYY-MM-DD" strings instead of JS Dates to avoid timezone shifts.
// NUMERIC columns are already returned as strings, which keeps money exact.
pg.types.setTypeParser(pg.types.builtins.DATE, (value: string) => value);

export const pool = new pg.Pool({ connectionString: env.databaseUrl, max: env.pgPoolMax });
