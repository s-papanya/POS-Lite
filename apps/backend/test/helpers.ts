// Shared fixtures for database tests.
import { randomBytes } from "node:crypto";
import { pool } from "../src/configs/db";
import { runSeeds } from "../src/scripts/runMigrations";
import * as usersService from "../src/services/users.service";
import type { Role } from "../src/repositories/auth.repository";
import type { FixedCostInput } from "../src/repositories/fixedCosts.repository";

/** Empties every table (ids restart at 1) and re-adds the default categories. */
export async function resetDatabase() {
  const { rows } = await pool.query<{ tablename: string }>(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'schema_migrations'`,
  );
  if (rows.length) {
    await pool.query(`TRUNCATE ${rows.map((r) => `"${r.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`);
  }
  const client = await pool.connect();
  try {
    await runSeeds(client);
  } finally {
    client.release();
  }
}

export async function categoryId(name: string, kind: "income" | "expense" = "expense"): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(
    `SELECT id FROM categories WHERE name = $1 AND kind = $2 AND parent_id IS NULL`,
    [name, kind],
  );
  if (!rows[0]) throw new Error(`No category ${name}`);
  return rows[0].id;
}

export async function createStore(name: string): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(`INSERT INTO stores (name) VALUES ($1) RETURNING id`, [name]);
  return rows[0]!.id;
}

export async function createUser(username: string, password: string, role: Role = "member") {
  const { id } = await usersService.createOrReset(username, password, username, role);
  return id;
}

/** Inserts an entry directly (no audit log); kind follows the category. */
export async function addEntry(storeId: number, date: string, category: number, amount: string) {
  await pool.query(
    `INSERT INTO transactions (store_id, date, kind, category_id, amount)
     SELECT $1, $2, kind, id, $4 FROM categories WHERE id = $3`,
    [storeId, date, category, amount],
  );
}

export async function addFixedCost(input: Partial<FixedCostInput> & Pick<FixedCostInput, "storeId" | "period" | "startDate">) {
  await pool.query(
    `INSERT INTO fixed_costs (store_id, category_id, name, period, amount, rate, open_days_only, start_date, end_date)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      input.storeId,
      input.categoryId ?? (await categoryId("ค่าแรง")),
      input.name ?? "test",
      input.period,
      input.amount ?? null,
      input.rate ?? null,
      input.openDaysOnly ?? false,
      input.startDate,
      input.endDate ?? null,
    ],
  );
}

/**
 * A random password for test accounts. Generated at run time so no password-like strings sit in
 * the repository (secret scanners would flag them, and they are never real credentials anyway).
 */
export const testPassword = () => randomBytes(12).toString("base64url");
