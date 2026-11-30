// Applies SQL files in database/migrations (once each, in filename order), then runs every file in
// database/seeds (seeds must be safe to re-run). Usage: npm run db:migrate
import "dotenv/config";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { pool } from "../configs/db";

// Works from both src/scripts (tsx) and dist/scripts (compiled).
const DATABASE_DIR = path.resolve(__dirname, "../../database");

async function sqlFiles(dir: string) {
  const files = await readdir(path.join(DATABASE_DIR, dir));
  return files.filter((f) => f.endsWith(".sql")).sort();
}

async function main() {
  const client = await pool.connect();
  try {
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
        console.log(`applied migration ${file}`);
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }
    }

    for (const file of await sqlFiles("seeds")) {
      await client.query(await readFile(path.join(DATABASE_DIR, "seeds", file), "utf8"));
      console.log(`ran seed ${file}`);
    }
    console.log("database is up to date");
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
