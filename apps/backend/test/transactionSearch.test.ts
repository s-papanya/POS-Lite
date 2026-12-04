// Search and filters on GET /transactions (History page).
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "../src/configs/db";
import { categoryId, createStore, createUser, resetDatabase, testPassword } from "./helpers";
import { startApi, type Api } from "./http";

const PASSWORD = testPassword();
let api: Api;
let cookie: string;
let shopA: number;
let shopB: number;

beforeAll(async () => {
  api = await startApi();
});

afterAll(async () => {
  await api.close();
  await pool.end();
});

async function add(body: Record<string, unknown>) {
  const res = await api.call("POST", "/transactions", { date: "2026-11-10", note: null, ...body }, cookie);
  expect(res.status).toBe(201);
  return res.json.transaction.id as number;
}

async function search(query: Record<string, string | number>) {
  const qs = new URLSearchParams({ from: "2026-11-01", to: "2026-11-30", ...query } as Record<string, string>);
  const res = await api.call("GET", `/transactions?${qs}`, undefined, cookie);
  expect(res.status).toBe(200);
  return (res.json.transactions as { id: number }[]).map((t) => t.id).sort((a, b) => a - b);
}

let pork: number;
let gas: number;
let sales: number;
let ice: number;
let meatSub: number;

beforeEach(async () => {
  await resetDatabase();
  await createUser("mom", PASSWORD, "member");
  cookie = await api.login("mom", PASSWORD);
  shopA = await createStore("ร้านก๋วยเตี๋ยว");
  shopB = await createStore("ร้านกาแฟ");

  const raw = await categoryId("วัตถุดิบ");
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO categories (name, kind, parent_id) VALUES ('หมู', 'expense', $1) RETURNING id`,
    [raw],
  );
  meatSub = rows[0]!.id;

  pork = await add({ storeId: shopA, categoryId: meatSub, amount: "500", supplier: "ตลาดไท", paymentMethod: "cash" });
  gas = await add({ storeId: shopA, categoryId: await categoryId("ค่าแก๊ส"), amount: "1500", note: "ถังใหญ่", paymentMethod: "transfer" });
  sales = await add({ storeId: shopB, categoryId: await categoryId("ยอดขาย", "income"), amount: "4200", channel: "Grab" });
  ice = await add({ storeId: shopB, categoryId: raw, amount: "40", note: "น้ำแข็ง 100%_จริง" });
});

describe("GET /transactions search and filters", () => {
  it("without filters lists everything in the range", async () => {
    expect(await search({})).toEqual([pork, gas, sales, ice]);
  });

  it("matches words in the note, category, supplier, channel and store", async () => {
    expect(await search({ q: "ถังใหญ่" })).toEqual([gas]);
    expect(await search({ q: "หมู" })).toEqual([pork]); // subcategory name
    expect(await search({ q: "ตลาด" })).toEqual([pork]); // supplier, partial word
    expect(await search({ q: "grab" })).toEqual([sales]); // channel, case-insensitive
    expect(await search({ q: "กาแฟ" })).toEqual([sales, ice]); // store name
    expect(await search({ q: "mom" })).toEqual([pork, gas, sales, ice]); // who recorded it
  });

  it("requires every word to match", async () => {
    expect(await search({ q: "วัตถุดิบ ตลาดไท" })).toEqual([pork]);
    expect(await search({ q: "วัตถุดิบ แก๊ส" })).toEqual([]);
  });

  it("matches an exact amount, with or without a thousands separator", async () => {
    expect(await search({ q: "1500" })).toEqual([gas]);
    expect(await search({ q: "1,500" })).toEqual([gas]);
    expect(await search({ q: "500" })).toEqual([pork]); // not 1500: amounts match exactly
  });

  it("treats % and _ literally", async () => {
    expect(await search({ q: "100%_" })).toEqual([ice]);
    expect(await search({ q: "%" })).toEqual([ice]);
  });

  it("filters by kind, payment method and store", async () => {
    expect(await search({ kind: "income" })).toEqual([sales]);
    expect(await search({ kind: "expense", paymentMethod: "cash" })).toEqual([pork]);
    expect(await search({ storeId: shopA })).toEqual([pork, gas]);
  });

  it("a main category includes its subcategories", async () => {
    const raw = await categoryId("วัตถุดิบ");
    expect(await search({ categoryId: raw })).toEqual([pork, ice]);
    expect(await search({ categoryId: meatSub })).toEqual([pork]);
  });

  it("rejects invalid filters", async () => {
    const base = "from=2026-11-01&to=2026-11-30";
    for (const bad of ["kind=other", "paymentMethod=gold", "categoryId=abc", `q=${"x".repeat(101)}`]) {
      expect((await api.call("GET", `/transactions?${base}&${bad}`, undefined, cookie)).status).toBe(400);
    }
  });
});
