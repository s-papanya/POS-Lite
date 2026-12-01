import { describe, expect, it } from "vitest";
import { fromSatang, toSatang } from "../src/helpers/money";

describe("toSatang / fromSatang", () => {
  it.each([
    ["0", 0],
    ["5", 500],
    ["5.5", 550],
    ["5.05", 505],
    ["1234.99", 123499],
    ["-322.58", -32258],
  ])("parses %s", (text, satang) => {
    expect(toSatang(text)).toBe(satang);
  });

  it("formats with two decimals and keeps the sign", () => {
    expect(fromSatang(0)).toBe("0.00");
    expect(fromSatang(5)).toBe("0.05");
    expect(fromSatang(123499)).toBe("1234.99");
    expect(fromSatang(-32258)).toBe("-322.58");
    expect(fromSatang(-5)).toBe("-0.05");
  });

  it("round-trips without floating point drift", () => {
    // 0.1 + 0.2 style errors must not appear when summing many amounts.
    const total = Array.from({ length: 1000 }, () => toSatang("0.10")).reduce((a, b) => a + b, 0);
    expect(fromSatang(total)).toBe("100.00");
  });

  it("rejects malformed values", () => {
    expect(() => toSatang("1,000")).toThrow();
    expect(() => toSatang("1.234")).toThrow();
    expect(() => toSatang("abc")).toThrow();
  });
});
