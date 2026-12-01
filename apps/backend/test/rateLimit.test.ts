// Own file: the login limiter keeps its counts in module memory, and each test file gets fresh modules.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pool } from "../src/configs/db";
import { createUser, resetDatabase, testPassword } from "./helpers";
import { startApi, type Api } from "./http";

const MOM_PASSWORD = testPassword();
const WRONG_PASSWORD = testPassword();

let api: Api;

beforeAll(async () => {
  await resetDatabase();
  await createUser("mom", MOM_PASSWORD, "member");
  api = await startApi();
});

afterAll(async () => {
  await api.close();
  await pool.end();
});

describe("login rate limit", () => {
  it("never counts successful logins", async () => {
    for (let i = 0; i < 15; i++) await api.login("mom", MOM_PASSWORD);
  });

  it("locks the address out after 10 failed attempts, even for the right password", async () => {
    for (let i = 0; i < 10; i++) {
      expect((await api.call("POST", "/auth/login", { username: "mom", password: WRONG_PASSWORD })).status).toBe(401);
    }
    expect((await api.call("POST", "/auth/login", { username: "mom", password: MOM_PASSWORD })).status).toBe(429);
  });
});
