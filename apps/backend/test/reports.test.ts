// Profit and fixed-cost rules, checked against a real PostgreSQL database because the
// per-day fixed-cost logic lives in SQL (repositories/reports.repository.ts).
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pool } from "../src/configs/db";
import * as reports from "../src/services/reports.service";
import { addEntry, addFixedCost, categoryId, createStore, resetDatabase } from "./helpers";

let shopA: number;
let shopB: number;
let sales: number;
let ingredients: number;

beforeEach(async () => {
  await resetDatabase();
  shopA = await createStore("A");
  shopB = await createStore("B");
  sales = await categoryId("ยอดขาย", "income");
  ingredients = await categoryId("วัตถุดิบ");
});

afterEach(() => {
  vi.useRealTimers();
});

afterAll(async () => {
  await pool.end();
});

const day = async (date: string, storeId?: number) =>
  (await reports.daily({ storeId, from: date, to: date })).days[0]!;

describe("daily profit", () => {
  it("is income minus recorded expenses, per store and for all stores", async () => {
    await addEntry(shopA, "2025-03-03", sales, "3000");
    await addEntry(shopA, "2025-03-03", ingredients, "1200.50");
    await addEntry(shopB, "2025-03-03", sales, "800");

    expect(await day("2025-03-03", shopA)).toMatchObject({ income: "3000.00", expense: "1200.50", profit: "1799.50" });
    expect(await day("2025-03-03", shopB)).toMatchObject({ profit: "800.00" });
    expect(await day("2025-03-03")).toMatchObject({ income: "3800.00", profit: "2599.50" });
  });

  it("lists every day in the range, including days with no entries", async () => {
    await addEntry(shopA, "2025-03-02", sales, "100");
    const r = await reports.daily({ from: "2025-03-01", to: "2025-03-03" });
    expect(r.days.map((d) => [d.date, d.profit])).toEqual([
      ["2025-03-01", "0.00"],
      ["2025-03-02", "100.00"],
      ["2025-03-03", "0.00"],
    ]);
    expect(r.total.profit).toBe("100.00");
  });
});

describe("fixed costs", () => {
  it("a daily cost counts every day by default", async () => {
    await addFixedCost({ storeId: shopA, period: "daily", amount: "500", startDate: "2025-03-01" });
    const r = await reports.daily({ storeId: shopA, from: "2025-03-01", to: "2025-03-03" });
    expect(r.days.map((d) => d.fixedCost)).toEqual(["500.00", "500.00", "500.00"]);
    expect(r.total.profit).toBe("-1500.00");
  });

  it("an open-days-only daily cost skips days without income (days off)", async () => {
    await addFixedCost({ storeId: shopA, period: "daily", amount: "500", startDate: "2025-03-01", openDaysOnly: true });
    await addEntry(shopA, "2025-03-01", sales, "3000");
    // 2025-03-02: day off, only an expense recorded (buying stock) — still a day off
    await addEntry(shopA, "2025-03-02", ingredients, "200");

    expect(await day("2025-03-01", shopA)).toMatchObject({ fixedCost: "500.00", profit: "2500.00" });
    expect(await day("2025-03-02", shopA)).toMatchObject({ fixedCost: "0.00", profit: "-200.00" });
  });

  it("open days are per store: sales in one store do not open the other", async () => {
    await addFixedCost({ storeId: shopA, period: "daily", amount: "500", startDate: "2025-03-01", openDaysOnly: true });
    await addEntry(shopB, "2025-03-01", sales, "3000");
    expect(await day("2025-03-01", shopA)).toMatchObject({ fixedCost: "0.00" });
  });

  it("a monthly cost is spread over the days of that month and rounded per day", async () => {
    await addFixedCost({ storeId: shopA, period: "monthly", amount: "2800", startDate: "2025-02-01" });
    await addFixedCost({ storeId: shopB, period: "monthly", amount: "10000", startDate: "2025-01-01" });
    expect((await day("2025-02-10", shopA)).fixedCost).toBe("100.00"); // 2800 / 28 (Feb 2025)
    expect((await day("2025-01-10", shopB)).fixedCost).toBe("322.58"); // 10000 / 31
    expect((await day("2025-04-10", shopB)).fixedCost).toBe("333.33"); // 10000 / 30
    // Counted every day, open or not.
    const feb = await reports.daily({ storeId: shopA, from: "2025-02-01", to: "2025-02-28" });
    expect(feb.total.fixedCost).toBe("2800.00");
  });

  it("a percent-of-sales cost is that share of the store's income, and nothing on days without sales", async () => {
    await addFixedCost({ storeId: shopA, period: "percent_of_sales", rate: "10", startDate: "2025-03-01", categoryId: await categoryId("ค่าเช่า") });
    await addEntry(shopA, "2025-03-01", sales, "3000");
    await addEntry(shopA, "2025-03-01", await categoryId("รายรับอื่นๆ", "income"), "55.55");
    await addEntry(shopB, "2025-03-01", sales, "9999"); // other store's sales don't count

    expect(await day("2025-03-01", shopA)).toMatchObject({ fixedCost: "305.56", salesLinkedCost: "305.56" }); // 10% of 3055.55
    expect(await day("2025-03-02", shopA)).toMatchObject({ fixedCost: "0.00", profit: "0.00" });
  });

  it("the documented example: wage 500 on open days + rent 10% → selling 3,000 costs 800", async () => {
    await addFixedCost({ storeId: shopA, period: "daily", amount: "500", startDate: "2025-03-01", openDaysOnly: true });
    await addFixedCost({ storeId: shopA, period: "percent_of_sales", rate: "10", startDate: "2025-03-01" });
    await addEntry(shopA, "2025-03-02", sales, "3000");
    expect(await day("2025-03-02", shopA)).toMatchObject({ fixedCost: "800.00", profit: "2200.00" });
    expect(await day("2025-03-03", shopA)).toMatchObject({ fixedCost: "0.00", profit: "0.00" });
  });

  it("start and end dates are inclusive", async () => {
    await addFixedCost({ storeId: shopA, period: "daily", amount: "100", startDate: "2025-03-02", endDate: "2025-03-03" });
    const r = await reports.daily({ storeId: shopA, from: "2025-03-01", to: "2025-03-04" });
    expect(r.days.map((d) => d.fixedCost)).toEqual(["0.00", "100.00", "100.00", "0.00"]);
  });
});

describe("by category", () => {
  it("groups subcategories under their parent and includes fixed costs", async () => {
    const { rows } = await pool.query<{ id: number }>(
      `INSERT INTO categories (name, kind, parent_id) VALUES ('หมู', 'expense', $1) RETURNING id`,
      [ingredients],
    );
    const pork = rows[0]!.id;
    await addEntry(shopA, "2025-03-01", ingredients, "100");
    await addEntry(shopA, "2025-03-01", pork, "250");
    await addEntry(shopA, "2025-03-01", sales, "1000");
    await addFixedCost({ storeId: shopA, period: "daily", amount: "50", startDate: "2025-03-01" });

    const r = await reports.byCategory({ storeId: shopA, from: "2025-03-01", to: "2025-03-01" });
    const raw = r.categories.find((c) => c.categoryId === ingredients)!;
    expect(raw.total).toBe("350.00");
    expect(raw.children.map((c) => [c.name, c.total])).toEqual([
      ["หมู", "250.00"],
      ["ไม่ระบุหมวดย่อย", "100.00"],
    ]);
    const wages = r.categories.find((c) => c.name === "ค่าแรง")!;
    expect(wages).toMatchObject({ recorded: "0.00", fixedCost: "50.00", total: "50.00" });
    // Income categories come first.
    expect(r.categories[0]!.kind).toBe("income");
  });
});

describe("monthly", () => {
  it("equals the sum of the daily report for each month", async () => {
    await addFixedCost({ storeId: shopA, period: "monthly", amount: "3100", startDate: "2025-01-01" });
    await addEntry(shopA, "2025-01-15", sales, "5000");
    await addEntry(shopA, "2025-02-20", sales, "4000.40");

    const m = await reports.monthly({ from: "2025-01", to: "2025-03" });
    for (const month of m.months) {
      const [y, mo] = month.month.split("-").map(Number);
      const last = new Date(Date.UTC(y!, mo!, 0)).getUTCDate();
      const d = await reports.daily({ from: `${month.month}-01`, to: `${month.month}-${last}` });
      expect(month.profit).toBe(d.total.profit);
      expect(month.days).toBe(last);
    }
    expect(m.months[0]).toMatchObject({ month: "2025-01", income: "5000.00", fixedCost: "3100.00", profit: "1900.00" });
  });

  it("counts the current month only up to today (Thailand time) and lists future months as empty", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2025-03-10T20:00:00Z")); // 03:00 on 11 March in Thailand
    await addFixedCost({ storeId: shopA, period: "daily", amount: "100", startDate: "2025-03-01" });

    const m = await reports.monthly({ from: "2025-03", to: "2025-04" });
    expect(m.today).toBe("2025-03-11");
    expect(m.months[0]).toMatchObject({ month: "2025-03", days: 11, fixedCost: "1100.00" });
    expect(m.months[1]).toMatchObject({ month: "2025-04", days: 0, profit: "0.00" });
  });
});

describe("by store", () => {
  it("store totals add up to the all-stores total; closed stores without activity are left out", async () => {
    const closed = await createStore("Closed");
    await pool.query(`UPDATE stores SET is_active = FALSE WHERE id = $1`, [closed]);
    await addEntry(shopA, "2025-03-01", sales, "1000");
    await addEntry(shopB, "2025-03-01", sales, "500");
    await addFixedCost({ storeId: shopB, period: "daily", amount: "100", startDate: "2025-03-01" });

    const range = { from: "2025-03-01", to: "2025-03-02" };
    const r = await reports.byStore(range);
    expect(r.stores.map((s) => [s.storeName, s.profit])).toEqual([
      ["A", "1000.00"],
      ["B", "300.00"],
    ]);
    const all = await reports.daily(range);
    expect(all.total.profit).toBe("1300.00");
  });
});
