// HTTP-level tests: login, sessions, roles and validation, using the real Express app.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "../src/configs/db";
import { categoryId, createStore, createUser, resetDatabase, testPassword } from "./helpers";
import { startApi, type Api } from "./http";

const OWNER_PASSWORD = testPassword();
const MOM_PASSWORD = testPassword();
const NEW_PASSWORD = testPassword();
const WRONG_PASSWORD = testPassword();

let api: Api;
const call: Api["call"] = (...args) => api.call(...args);
const login: Api["login"] = (...args) => api.login(...args);

beforeAll(async () => {
  api = await startApi();
});

afterAll(async () => {
  await api.close();
  await pool.end();
});

beforeEach(async () => {
  await resetDatabase();
  await createUser("owner", OWNER_PASSWORD, "admin");
  await createUser("mom", MOM_PASSWORD, "member");
});

describe("auth", () => {
  it("rejects a wrong password and unknown users the same way", async () => {
    expect((await call("POST", "/auth/login", { username: "mom", password: WRONG_PASSWORD })).status).toBe(401);
    expect((await call("POST", "/auth/login", { username: "ghost", password: WRONG_PASSWORD })).status).toBe(401);
  });

  it("sets an httpOnly session cookie; usernames are case-insensitive", async () => {
    const res = await call("POST", "/auth/login", { username: "MOM", password: MOM_PASSWORD });
    expect(res.status).toBe(200);
    expect(res.json.user).toMatchObject({ username: "mom", role: "member" });
    expect(res.headers.get("set-cookie")).toMatch(/HttpOnly/i);
  });

  it("requires a session for the API (except health)", async () => {
    expect((await call("GET", "/health")).status).toBe(200);
    expect((await call("GET", "/stores")).status).toBe(401);
    const cookie = await login("mom", MOM_PASSWORD);
    expect((await call("GET", "/stores", undefined, cookie)).status).toBe(200);
  });

  it("logout ends the session", async () => {
    const cookie = await login("mom", MOM_PASSWORD);
    expect((await call("POST", "/auth/logout", {}, cookie)).status).toBe(204);
    expect((await call("GET", "/auth/me", undefined, cookie)).status).toBe(401);
  });

  it("a deactivated account is signed out and cannot log in", async () => {
    const admin = await login("owner", OWNER_PASSWORD);
    const mom = await login("mom", MOM_PASSWORD);
    const momId = (await call("GET", "/auth/me", undefined, mom)).json.user.id;
    expect((await call("PATCH", `/users/${momId}`, { isActive: false }, admin)).status).toBe(200);
    expect((await call("GET", "/auth/me", undefined, mom)).status).toBe(401);
    expect((await call("POST", "/auth/login", { username: "mom", password: MOM_PASSWORD })).status).toBe(401);
  });

  it("an admin cannot remove their own admin access", async () => {
    const admin = await login("owner", OWNER_PASSWORD);
    const me = (await call("GET", "/auth/me", undefined, admin)).json.user.id;
    expect((await call("PATCH", `/users/${me}`, { role: "member" }, admin)).status).toBe(400);
  });

  it("changing your password requires the current one and keeps you signed in", async () => {
    const mom = await login("mom", MOM_PASSWORD);
    expect((await call("POST", "/auth/password", { currentPassword: WRONG_PASSWORD, newPassword: NEW_PASSWORD }, mom)).status).toBe(400);
    expect((await call("POST", "/auth/password", { currentPassword: MOM_PASSWORD, newPassword: NEW_PASSWORD }, mom)).status).toBe(204);
    expect((await call("GET", "/auth/me", undefined, mom)).status).toBe(200);
    await login("mom", NEW_PASSWORD);
  });
});

describe("roles", () => {
  it("members can record and read reports but not change settings", async () => {
    const storeId = await createStore("A");
    const mom = await login("mom", MOM_PASSWORD);

    expect((await call("POST", "/stores", { name: "x" }, mom)).status).toBe(403);
    expect((await call("POST", "/categories", { name: "x", kind: "expense" }, mom)).status).toBe(403);
    expect((await call("GET", "/users", undefined, mom)).status).toBe(403);
    expect((await call("GET", "/audit-logs?from=2025-01-01&to=2025-01-31", undefined, mom)).status).toBe(403);

    const created = await call("POST", "/transactions", { storeId, date: "2025-03-01", categoryId: await categoryId("ยอดขาย", "income"), amount: "1500" }, mom);
    expect(created.status).toBe(201);
    expect(created.json.transaction).toMatchObject({ kind: "income", amount: "1500.00" });
    expect((await call("GET", "/reports/daily?from=2025-03-01&to=2025-03-01", undefined, mom)).json.total.income).toBe("1500.00");
  });

  it("admins can manage stores and users", async () => {
    const admin = await login("owner", OWNER_PASSWORD);
    expect((await call("POST", "/stores", { name: "ร้านใหม่" }, admin)).status).toBe(201);
    const user = await call("POST", "/users", { username: "staff", displayName: "Staff", password: testPassword() }, admin);
    expect(user.status).toBe(201);
    expect(user.json.user.role).toBe("member");
  });
});

describe("entries", () => {
  it("validates input", async () => {
    const storeId = await createStore("A");
    const mom = await login("mom", MOM_PASSWORD);
    const sales = await categoryId("ยอดขาย", "income");
    const bad = (body: object) => call("POST", "/transactions", { storeId, date: "2025-03-01", categoryId: sales, amount: "10", ...body }, mom);
    expect((await bad({ amount: "-5" })).status).toBe(400);
    expect((await bad({ amount: "1.234" })).status).toBe(400);
    expect((await bad({ date: "2025-02-30" })).status).toBe(400);
    expect((await bad({ storeId: 9999 })).status).toBe(404);
  });

  it("saves several entries at once, all or none", async () => {
    const storeId = await createStore("A");
    const mom = await login("mom", MOM_PASSWORD);
    const ingredients = await categoryId("วัตถุดิบ");
    const sales = await categoryId("ยอดขาย", "income");
    const batch = (items: object[]) => call("POST", "/transactions/batch", { storeId, date: "2025-03-02", items }, mom);

    const saved = await batch([
      { categoryId: ingredients, amount: "500", note: "หมู" },
      { categoryId: ingredients, amount: "1200.50", quantity: "2", unit: "กก." },
      { categoryId: sales, amount: "3000" },
    ]);
    expect(saved.status).toBe(201);
    expect(saved.json.transactions).toHaveLength(3);
    expect(saved.json.transactions[0]).toMatchObject({ kind: "expense", amount: "500.00", note: "หมู", date: "2025-03-02" });
    expect(saved.json.transactions[2]).toMatchObject({ kind: "income", amount: "3000.00" });

    // One bad item (unknown category) saves nothing.
    expect((await batch([{ categoryId: ingredients, amount: "10" }, { categoryId: 99999, amount: "10" }])).status).toBe(404);
    expect((await batch([])).status).toBe(400);
    const list = await call("GET", `/transactions?from=2025-03-02&to=2025-03-02&storeId=${storeId}`, undefined, mom);
    expect(list.json.transactions).toHaveLength(3);
  });

  it("create, edit and delete are recorded in the activity log with the person's name", async () => {
    const storeId = await createStore("A");
    const mom = await login("mom", MOM_PASSWORD);
    const admin = await login("owner", OWNER_PASSWORD);
    const cat = await categoryId("วัตถุดิบ");

    const { json } = await call("POST", "/transactions", { storeId, date: "2025-03-01", categoryId: cat, amount: "450" }, mom);
    const id = json.transaction.id;
    await call("PUT", `/transactions/${id}`, { storeId, date: "2025-03-01", categoryId: cat, amount: "500" }, mom);
    expect((await call("DELETE", `/transactions/${id}`, undefined, mom)).status).toBe(204);

    // The log is filtered by when the change happened (now), not by the entry's date.
    const iso = (d: Date) => d.toISOString().slice(0, 10);
    const from = iso(new Date(Date.now() - 2 * 86_400_000));
    const to = iso(new Date(Date.now() + 2 * 86_400_000));
    const res = await call("GET", `/audit-logs?from=${from}&to=${to}`, undefined, admin);
    expect(res.status).toBe(200);
    const logs = res.json.logs;
    expect(logs.map((l: { action: string }) => l.action)).toEqual(["delete", "update", "create"]);
    expect(logs.every((l: { userName: string }) => l.userName === "mom")).toBe(true);
    expect(logs[1].before.amount).toBe("450.00");
    expect(logs[1].after.amount).toBe("500.00");
  });
});
