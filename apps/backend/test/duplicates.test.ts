// Possible duplicates: an entry that looks like a saved one is refused until the user confirms.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "../src/configs/db";
import { categoryId, createStore, createUser, resetDatabase, testPassword } from "./helpers";
import { startApi, type Api } from "./http";

const MOM_PASSWORD = testPassword();
const SISTER_PASSWORD = testPassword();

let api: Api;
let mom: string;
let sister: string;
let storeId: number;
let otherStoreId: number;
let rawId: number;
let porkId: number;
let chickenId: number;
let gasId: number;

beforeAll(async () => {
  api = await startApi();
});

afterAll(async () => {
  await api.close();
  await pool.end();
});

beforeEach(async () => {
  await resetDatabase();
  await createUser("mom", MOM_PASSWORD, "member");
  await createUser("sister", SISTER_PASSWORD, "member");
  storeId = await createStore("ร้านก๋วยเตี๋ยว");
  otherStoreId = await createStore("ร้านส้มตำ");
  rawId = await categoryId("วัตถุดิบ");
  gasId = await categoryId("ค่าแก๊ส");
  const sub = async (name: string) =>
    (await pool.query<{ id: number }>(`INSERT INTO categories (name, kind, parent_id) VALUES ($1, 'expense', $2) RETURNING id`, [name, rawId])).rows[0]!.id;
  porkId = await sub("หมู");
  chickenId = await sub("ไก่");
  mom = await api.login("mom", MOM_PASSWORD);
  sister = await api.login("sister", SISTER_PASSWORD);
});

const DATE = "2026-12-01";
const post = (body: object, cookie = mom) => api.call("POST", "/transactions", { storeId, date: DATE, ...body }, cookie);
const count = async () => (await pool.query<{ n: number }>(`SELECT count(*)::int AS n FROM transactions`)).rows[0]!.n;

describe("duplicate entries", () => {
  it("refuses the same store, date, category and amount, showing who saved the first one", async () => {
    expect((await post({ categoryId: gasId, amount: "400" })).status).toBe(201);

    const again = await post({ categoryId: gasId, amount: "400.00" }, sister);
    expect(again.status).toBe(409);
    expect(again.json.error).toBe("Possible duplicate");
    expect(again.json.duplicates).toMatchObject([{ categoryId: gasId, amount: "400.00", createdByName: "mom", storeId, date: DATE }]);
    expect(await count()).toBe(1);

    // After seeing the warning the user can still save it on purpose (e.g. two gas tanks).
    expect((await post({ categoryId: gasId, amount: "400", allowDuplicate: true }, sister)).status).toBe(201);
    expect(await count()).toBe(2);
  });

  it("does not flag a different amount, date, store or sibling subcategory", async () => {
    await post({ categoryId: porkId, amount: "500" });
    expect((await post({ categoryId: porkId, amount: "501" })).status).toBe(201);
    expect((await post({ categoryId: porkId, amount: "500", date: "2026-12-02" })).status).toBe(201);
    expect((await post({ categoryId: porkId, amount: "500", storeId: otherStoreId })).status).toBe(201);
    expect((await post({ categoryId: chickenId, amount: "500" })).status).toBe(201);
    expect((await post({ categoryId: gasId, amount: "500" })).status).toBe(201);
  });

  it("matches a subcategory with its main category, both ways", async () => {
    await post({ categoryId: porkId, amount: "500" });
    expect((await post({ categoryId: rawId, amount: "500" })).status).toBe(409);

    await post({ categoryId: rawId, amount: "700" });
    expect((await post({ categoryId: chickenId, amount: "700" })).status).toBe(409);
  });

  it("checks a batch against saved entries; nothing is saved when one row matches", async () => {
    await post({ categoryId: gasId, amount: "400" });
    const batch = (items: object[], extra: object = {}) =>
      api.call("POST", "/transactions/batch", { storeId, date: DATE, items, ...extra }, mom);

    const res = await batch([{ categoryId: porkId, amount: "500" }, { categoryId: gasId, amount: "400" }]);
    expect(res.status).toBe(409);
    expect(res.json.duplicates).toHaveLength(1);
    expect(await count()).toBe(1);

    // Two equal rows in the same batch are not compared with each other.
    expect((await batch([{ categoryId: porkId, amount: "500" }, { categoryId: porkId, amount: "500" }])).status).toBe(201);
    // A bad category is still a 404, checked before duplicates.
    expect((await batch([{ categoryId: gasId, amount: "400" }, { categoryId: 99999, amount: "1" }])).status).toBe(404);
    expect((await batch([{ categoryId: gasId, amount: "400" }], { allowDuplicate: true })).status).toBe(201);
  });

  it("checks a typed message before saving anything, and saves it when confirmed", async () => {
    await post({ categoryId: porkId, amount: "500" });
    const send = (extra: object = {}) =>
      api.call("POST", "/quick-entries", { message: "ซื้อหมู 2 กิโล 500 บาท", storeId, date: DATE, ...extra }, sister);

    const res = await send();
    expect(res.status).toBe(409);
    expect(res.json.duplicates).toMatchObject([{ categoryId: porkId, amount: "500.00", createdByName: "mom" }]);
    expect(await count()).toBe(1);
    expect((await pool.query(`SELECT count(*)::int AS n FROM quick_entries`)).rows[0].n).toBe(0);

    expect((await send({ allowDuplicate: true })).status).toBe(201);
    expect(await count()).toBe(2);
  });

  it("does not check edits", async () => {
    await post({ categoryId: gasId, amount: "400" });
    const second = await post({ categoryId: gasId, amount: "300" });
    const res = await api.call("PUT", `/transactions/${second.json.transaction.id}`, { storeId, date: DATE, categoryId: gasId, amount: "400" }, mom);
    expect(res.status).toBe(200);
  });
});
