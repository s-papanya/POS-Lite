// Runs in each test worker before the test file is imported. configs/env reads process.env when
// first loaded, so the database URL must be set here, not inside a test.
import { TEST_DATABASE_URL, assertTestDatabase } from "./testDatabase";

assertTestDatabase(TEST_DATABASE_URL);
process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.NODE_ENV = "test";
process.env.PG_POOL_MAX = "4";
delete process.env.ORIGIN_SECRET;
delete process.env.CLIENT_IP_HEADER;
