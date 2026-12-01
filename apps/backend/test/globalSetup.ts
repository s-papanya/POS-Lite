// Runs once before all test files: (re)creates the test database schema and applies migrations.
import pg from "pg";
import { runMigrations } from "../src/scripts/runMigrations";
import { TEST_DATABASE_URL, assertTestDatabase } from "./testDatabase";

export default async function setup() {
  const dbName = assertTestDatabase(TEST_DATABASE_URL);

  // Create the database on first run (needs CREATEDB; the Docker Compose user has it).
  const adminUrl = new URL(TEST_DATABASE_URL);
  adminUrl.pathname = "/postgres";
  const admin = new pg.Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  try {
    const { rowCount } = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
    if (!rowCount) await admin.query(`CREATE DATABASE "${dbName.replace(/"/g, '""')}"`);
  } finally {
    await admin.end();
  }

  // Start from an empty schema so every run tests the migrations from scratch.
  const client = new pg.Client({ connectionString: TEST_DATABASE_URL });
  await client.connect();
  try {
    await client.query("DROP SCHEMA IF EXISTS public CASCADE");
    await client.query("CREATE SCHEMA public");
    await runMigrations(client);
  } finally {
    await client.end();
  }
}
