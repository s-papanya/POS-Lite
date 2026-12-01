// Applies new SQL migrations and runs the seeds. Usage: npm run db:migrate
import "dotenv/config";
import { pool } from "../configs/db";
import { runMigrations } from "./runMigrations";

async function main() {
  const client = await pool.connect();
  try {
    await runMigrations(client, (message) => console.log(message));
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
