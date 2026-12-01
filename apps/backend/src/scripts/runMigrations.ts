import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { ClientBase } from "pg";

// Works from both src/scripts (tsx, tests) and dist/scripts (compiled).
const DATABASE_DIR = path.resolve(__dirname, "../../database");

async function sqlFiles(dir: string) {
  const files = await readdir(path.join(DATABASE_DIR, dir));
  return files.filter((f) => f.endsWith(".sql")).sort();
}

/**
 * Applies SQL files in database/migrations (once each, in filename order, each in a transaction),
 * then runs every file in database/seeds (seeds must be safe to re-run).
 */
export async function runMigrations(client: ClientBase, log: (message: string) => void = () => {}) {
  await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name TEXT PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  const { rows } = await client.query<{ name: string }>(`SELECT name FROM schema_migrations`);
  const applied = new Set(rows.map((r) => r.name));

  for (const file of await sqlFiles("migrations")) {
    if (applied.has(file)) continue;
    const sql = await readFile(path.join(DATABASE_DIR, "migrations", file), "utf8");
    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query(`INSERT INTO schema_migrations (name) VALUES ($1)`, [file]);
      await client.query("COMMIT");
      log(`applied migration ${file}`);
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    }
  }

  await runSeeds(client, log);
}

export async function runSeeds(client: ClientBase, log: (message: string) => void = () => {}) {
  for (const file of await sqlFiles("seeds")) {
    await client.query(await readFile(path.join(DATABASE_DIR, "seeds", file), "utf8"));
    log(`ran seed ${file}`);
  }
}
