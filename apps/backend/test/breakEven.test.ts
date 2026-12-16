// Inputs of the break-even page (GET /break-even): the sales window, the fixed-cost rules in force
// and the planned opening days. The break-even math itself is tested in the frontend
// (features/breakEven/breakEven.test.ts).
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pool } from "../src/configs/db";
import * as breakEven from "../src/services/breakEven.service";
import { addEntry, addFixedCost, categoryId, createStore, createUser, resetDatabase, testPassword } from "./helpers";
import { startApi } from "./http";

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

/** Today is 11 March 2025 in Thailand, so the window ends on 10 March. */
const onMarch11 = () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2025-03-10T20:00:00Z")); // 03:00 on 11 March in Thailand
};

describe("sales window", () => {
  it("averages income over days with sales and divides expenses by income", async () => {
    onMarch11();
    await addEntry(shopA, "2025-03-03", sales, "3000");
    await addEntry(shopA, "2025-03-04", sales, "2000");
    await addEntry(shopA, "2025-03-04", sales, "1000.01"); // same day: still one sales day
    await addEntry(shopA, "2025-03-05", ingredients, "1500"); // a purchase on a day without sales
    await addEntry(shopA, "2025-01-01", sales, "99999"); // before the window
    await addEntry(shopA, "2025-03-11", sales, "5000"); // today: still being recorded
    await addEntry(shopB, "2025-03-03", sales, "7777"); // another store

    const r = await breakEven.forStore({ storeId: shopA, days: 30 });
    expect(r.today).toBe("2025-03-11");
    expect(r.window).toEqual({
      from: "2025-02-09",
      to: "2025-03-10",
      days: 30,
      salesDays: 2,
      income: "6000.01",
      expense: "1500.00",
      averageDailySales: "3000.01", // 6000.01 / 2, rounded to satang
      recordedCostRate: 0.25,
    });
  });

  it("has no average or cost rate without sales", async () => {
    onMarch11();
    await addEntry(shopA, "2025-03-05", ingredients, "1500");
    const r = await breakEven.forStore({ storeId: shopA, days: 90 });
    expect(r.window).toMatchObject({ salesDays: 0, averageDailySales: null, recordedCostRate: null });
  });
});

describe("fixed costs", () => {
  it("lists only rules in force today, sorted by how they behave", async () => {
    onMarch11();
    await addFixedCost({ storeId: shopA, name: "ค่าเช่า", period: "monthly", amount: "9000", startDate: "2025-01-01" });
    await addFixedCost({ storeId: shopA, name: "ค่าจ้าง", period: "daily", amount: "300", openDaysOnly: true, startDate: "2025-01-01" });
    await addFixedCost({ storeId: shopA, name: "ค่าไฟ", period: "daily", amount: "100", startDate: "2025-01-01" });
    await addFixedCost({ storeId: shopA, name: "GP", period: "percent_of_sales", rate: "10", startDate: "2025-01-01" });
    await addFixedCost({ storeId: shopA, name: "เลิกแล้ว", period: "monthly", amount: "500", startDate: "2025-01-01", endDate: "2025-03-10" });
    await addFixedCost({ storeId: shopA, name: "ยังไม่เริ่ม", period: "monthly", amount: "500", startDate: "2025-03-12" });
    await addFixedCost({ storeId: shopB, name: "ร้านอื่น", period: "monthly", amount: "500", startDate: "2025-01-01" });

    const r = await breakEven.forStore({ storeId: shopA, days: 90 });
    expect(r.fixedCosts.map((f) => [f.name, f.kind, f.amount, f.rate])).toEqual([
      ["ค่าเช่า", "monthly", "9000.00", null],
      ["ค่าจ้าง", "perOpenDay", "300.00", null],
      ["ค่าไฟ", "daily", "100.00", null],
      ["GP", "percentOfSales", null, "10.00"],
    ]);
  });
});

describe("planned opening days", () => {
  it("counts the month's opening weekdays minus days off", async () => {
    onMarch11();
    // Closed on Sundays. March 2025 has 31 days and 5 Sundays.
    await pool.query(`UPDATE stores SET open_weekdays = '{1,2,3,4,5,6}' WHERE id = $1`, [shopA]);
    await pool.query(
      `INSERT INTO store_closures (store_id, start_date, end_date) VALUES
         ($1, '2025-03-20', '2025-03-21'),  -- Thursday and Friday
         ($1, '2025-03-30', '2025-03-30'),  -- a Sunday: already a day off
         ($1, '2025-02-27', '2025-03-01'),  -- only 1 March (a Saturday) is in this month
         ($2, '2025-03-24', '2025-03-24')`, // another store
      [shopA, shopB],
    );
    const r = await breakEven.forStore({ storeId: shopA, days: 90 });
    expect(r.month).toEqual({ month: "2025-03", daysInMonth: 31, openDays: 23, closedDays: 3 });
  });

  it("works for any month length", () => {
    expect(breakEven.plannedOpenDays("2024-02", [0, 1, 2, 3, 4, 5, 6], [])).toEqual({ daysInMonth: 29, openDays: 29, closedDays: 0 });
    expect(breakEven.plannedOpenDays("2025-02", [], [])).toEqual({ daysInMonth: 28, openDays: 0, closedDays: 0 });
  });
});

describe("GET /break-even", () => {
  it("is open to any logged-in user and checks its query", async () => {
    const api = await startApi();
    try {
      const password = testPassword();
      await createUser("mom", password);
      const mom = await api.login("mom", password);

      expect((await api.call("GET", `/break-even?storeId=${shopA}`)).status).toBe(401);

      const ok = await api.call("GET", `/break-even?storeId=${shopA}`, undefined, mom);
      expect(ok.status).toBe(200);
      expect(ok.json).toMatchObject({ store: { id: shopA, name: "A" }, window: { days: 90 } });

      expect((await api.call("GET", `/break-even`, undefined, mom)).status).toBe(400);
      expect((await api.call("GET", `/break-even?storeId=${shopA}&days=45`, undefined, mom)).status).toBe(400);
      expect((await api.call("GET", `/break-even?storeId=999`, undefined, mom)).status).toBe(404);
    } finally {
      await api.close();
    }
  });
});
