import { describe, expect, it } from "vitest";
import { dateRangeQuery, money } from "../src/schemas/common.schema";
import { fixedCostBody } from "../src/schemas/fixedCosts.schema";
import { monthRangeQuery } from "../src/schemas/reports.schema";

describe("money", () => {
  it.each([["100"], [100], ["99.99"], ["0.5"]])("accepts %s", (value) => {
    expect(money.safeParse(value).success).toBe(true);
  });
  it.each([["0"], ["-5"], ["1.234"], ["1,000"], [""], ["abc"]])("rejects %s", (value) => {
    expect(money.safeParse(value).success).toBe(false);
  });
});

describe("dateRangeQuery", () => {
  it("accepts a normal range and an optional store", () => {
    expect(dateRangeQuery.parse({ from: "2026-11-01", to: "2026-11-30", storeId: "2" })).toEqual({
      from: "2026-11-01",
      to: "2026-11-30",
      storeId: 2,
    });
  });
  it("rejects reversed and too-long ranges", () => {
    expect(dateRangeQuery.safeParse({ from: "2026-11-30", to: "2026-11-01" }).success).toBe(false);
    expect(dateRangeQuery.safeParse({ from: "2024-01-01", to: "2026-01-01" }).success).toBe(false);
  });
});

describe("monthRangeQuery", () => {
  it("allows up to 13 months", () => {
    expect(monthRangeQuery.safeParse({ from: "2025-12", to: "2026-12" }).success).toBe(true);
    expect(monthRangeQuery.safeParse({ from: "2025-11", to: "2026-12" }).success).toBe(false);
  });
  it("rejects invalid months", () => {
    expect(monthRangeQuery.safeParse({ from: "2026-13", to: "2026-12" }).success).toBe(false);
  });
});

describe("fixedCostBody", () => {
  const base = { storeId: 1, categoryId: 4, name: "x", startDate: "2026-01-01" };

  it("daily costs default to open days only", () => {
    const parsed = fixedCostBody.parse({ ...base, period: "daily", amount: "500" });
    expect(parsed).toMatchObject({ amount: "500", rate: null, openDaysOnly: true });
  });
  it("percent of sales needs a rate, not an amount", () => {
    expect(fixedCostBody.parse({ ...base, period: "percent_of_sales", rate: 10 })).toMatchObject({
      rate: "10",
      amount: null,
      openDaysOnly: false,
    });
    expect(fixedCostBody.safeParse({ ...base, period: "percent_of_sales", amount: "10" }).success).toBe(false);
    expect(fixedCostBody.safeParse({ ...base, period: "percent_of_sales", rate: 101 }).success).toBe(false);
  });
  it("end date cannot be before start date", () => {
    expect(fixedCostBody.safeParse({ ...base, period: "monthly", amount: "1", endDate: "2025-12-31" }).success).toBe(false);
  });
});
