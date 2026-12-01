// "พิมพ์ข้อความ": a member sends a message, recognised items are recorded, the rest wait for an admin.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "../src/configs/db";
import { categoryId, createStore, createUser, resetDatabase, testPassword } from "./helpers";
import { startApi, type Api } from "./http";

const OWNER_PASSWORD = testPassword();
const MOM_PASSWORD = testPassword();

let api: Api;
let admin: string;
let mom: string;
let storeId: number;
let porkId: number;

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
  await createStore("ร้านส้มตำ");
  storeId = await createStore("ร้านก๋วยเตี๋ยว");
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO categories (name, kind, parent_id) VALUES ('หมู', 'expense', $1) RETURNING id`,
    [await categoryId("วัตถุดิบ")],
  );
  porkId = rows[0]!.id;
  admin = await api.login("owner", OWNER_PASSWORD);
  mom = await api.login("mom", MOM_PASSWORD);
});

const MESSAGE = "วันนี้ลงทุนร้านก๋วยเตี๋ยวซื้อหมู 2 กิโล 500 บาท ไก่ 2 กิโล 500 บาท";

describe("quick entries", () => {
  it("previews without saving: store, date and items", async () => {
    const res = await api.call("POST", "/quick-entries/preview", { message: `เมื่อวาน${MESSAGE.slice(6)}`, today: "2026-12-01" }, mom);
    expect(res.status).toBe(200);
    expect(res.json).toMatchObject({ storeId, date: "2026-11-30" });
    expect(res.json.items).toMatchObject([
      { name: "หมู", amount: "500.00", categoryId: porkId, categoryName: "วัตถุดิบ › หมู", ready: true },
      { name: "ไก่", amount: "500.00", categoryId: null, ready: false },
    ]);
    const { rows } = await pool.query(`SELECT count(*)::int AS n FROM transactions`);
    expect(rows[0].n).toBe(0);
  });

  it("records recognised items and leaves the rest pending for an admin", async () => {
    const res = await api.call("POST", "/quick-entries", { message: MESSAGE, storeId, date: "2026-12-01" }, mom);
    expect(res.status).toBe(201);
    expect(res.json).toMatchObject({ recorded: 1, pending: 1 });

    const list = await api.call("GET", `/transactions?from=2026-12-01&to=2026-12-01&storeId=${storeId}`, undefined, mom);
    expect(list.json.transactions).toMatchObject([
      { categoryId: porkId, amount: "500.00", note: "หมู", quantity: "2", unit: "กก.", unitPrice: "250.00", kind: "expense" },
    ]);

    expect((await api.call("GET", "/quick-entries/pending/count", undefined, mom)).json.count).toBe(1);
    expect((await api.call("GET", "/quick-entries/pending", undefined, mom)).status).toBe(403);
    const pending = await api.call("GET", "/quick-entries/pending", undefined, admin);
    expect(pending.json.items).toMatchObject([
      { name: "ไก่", amount: "500.00", quantity: "2", storeId, date: "2026-12-01", message: MESSAGE, createdByName: "mom" },
    ]);
  });

  it("approving records the entry and learns the word for next time", async () => {
    await api.call("POST", "/quick-entries", { message: MESSAGE, storeId, date: "2026-12-01" }, mom);
    const [item] = (await api.call("GET", "/quick-entries/pending", undefined, admin)).json.items;
    const rawId = await categoryId("วัตถุดิบ");

    expect((await api.call("POST", `/quick-entries/items/${item.id}/approve`, { name: "ไก่", categoryId: rawId, amount: "500", quantity: "2", unit: "กก." }, mom)).status).toBe(403);
    const approved = await api.call("POST", `/quick-entries/items/${item.id}/approve`, { name: "ไก่", categoryId: rawId, amount: "500", quantity: "2", unit: "กก." }, admin);
    expect(approved.status).toBe(200);
    expect(approved.json.transaction).toMatchObject({ categoryId: rawId, amount: "500.00", note: "ไก่", date: "2026-12-01" });
    // Approving twice does not record twice.
    expect((await api.call("POST", `/quick-entries/items/${item.id}/approve`, { name: "ไก่", categoryId: rawId, amount: "500" }, admin)).status).toBe(409);

    const again = await api.call("POST", "/quick-entries", { message: "ไก่ 300", storeId, date: "2026-12-02" }, mom);
    expect(again.json).toMatchObject({ recorded: 1, pending: 0 });
    expect((await api.call("GET", "/quick-entries/keywords", undefined, admin)).json.keywords).toMatchObject([
      { keyword: "ไก่", kind: "expense", categoryId: rawId },
    ]);

    const { rows } = await pool.query(`SELECT count(*)::int AS n FROM audit_logs WHERE entity = 'transaction'`);
    expect(rows[0].n).toBe(3);
  });

  it("dismissing removes an item without recording it", async () => {
    await api.call("POST", "/quick-entries", { message: "อะไรก็ไม่รู้", storeId, date: "2026-12-01" }, mom);
    const [item] = (await api.call("GET", "/quick-entries/pending", undefined, admin)).json.items;
    expect(item).toMatchObject({ name: "อะไรก็ไม่รู้", amount: null });
    expect((await api.call("POST", `/quick-entries/items/${item.id}/dismiss`, {}, admin)).status).toBe(204);
    expect((await api.call("GET", "/quick-entries/pending/count", undefined, admin)).json.count).toBe(0);
  });

  it("validates input", async () => {
    expect((await api.call("POST", "/quick-entries", { message: " ", storeId, date: "2026-12-01" }, mom)).status).toBe(400);
    expect((await api.call("POST", "/quick-entries", { message: "หมู 500", storeId: 999, date: "2026-12-01" }, mom)).status).toBe(404);
  });
});
