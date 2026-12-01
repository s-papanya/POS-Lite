// The free-text parser behind "พิมพ์ข้อความ" (no database needed).
import { describe, expect, it } from "vitest";
import { parseQuickEntry, type ParseContext } from "../src/services/quickEntryParser";

const ctx: ParseContext = {
  stores: [
    { id: 1, name: "ร้านก๋วยเตี๋ยว" },
    { id: 2, name: "ข้าวมันไก่" },
  ],
  categories: [
    { id: 10, name: "ยอดขาย", kind: "income", parentId: null },
    { id: 11, name: "รายรับอื่นๆ", kind: "income", parentId: null },
    { id: 20, name: "วัตถุดิบ", kind: "expense", parentId: null },
    { id: 21, name: "หมู", kind: "expense", parentId: 20 },
    { id: 22, name: "ค่าแก๊ส", kind: "expense", parentId: null },
    { id: 23, name: "ค่าไฟ/ค่าน้ำ", kind: "expense", parentId: null },
  ],
  keywords: [],
};

const brief = (message: string, c: ParseContext = ctx) =>
  parseQuickEntry(message, c).items.map(({ name, amount, quantity, unit, categoryId, kind }) => ({
    name, amount, quantity, unit, categoryId, kind,
  }));

describe("parseQuickEntry", () => {
  it("reads the example message: store, two items, one recognised", () => {
    const result = parseQuickEntry("วันนี้ลงทุนร้านก๋วยเตี๋ยวซื้อหมู 2 กิโล 500 บาท ไก่ 2 กิโล 500 บาท", ctx);
    expect(result.storeId).toBe(1);
    expect(result.dayOffset).toBe(0);
    expect(result.items.map((i) => ({ name: i.name, amount: i.amount, quantity: i.quantity, unit: i.unit, categoryId: i.categoryId }))).toEqual([
      { name: "หมู", amount: "500.00", quantity: "2", unit: "กก.", categoryId: 21 },
      { name: "ไก่", amount: "500.00", quantity: "2", unit: "กก.", categoryId: null },
    ]);
  });

  it("uses learned words, exact first and then as a prefix", () => {
    const learned = { ...ctx, keywords: [{ keyword: "ไก่", kind: "expense" as const, categoryId: 20 }] };
    expect(brief("ไก่ 300 ไก่บด 100 ไข่ไก่ 120", learned).map((i) => i.categoryId)).toEqual([20, 20, null]);
  });

  it("handles no spaces, Thai digits, thousands separators and lines", () => {
    expect(brief("หมู2กิโล500บาท\nแก๊ส ๑,๒๐๐")).toEqual([
      { name: "หมู", amount: "500.00", quantity: "2", unit: "กก.", categoryId: 21, kind: "expense" },
      { name: "แก๊ส", amount: "1200.00", quantity: null, unit: null, categoryId: 22, kind: "expense" },
    ]);
  });

  it("does not let ค่าน้ำ catch น้ำปลา", () => {
    expect(brief("น้ำปลา 2 ขวด 80, ค่าน้ำ 300").map((i) => i.categoryId)).toEqual([null, 23]);
  });

  it("recognises sales as income", () => {
    expect(brief("ขายได้ 3,500 บาท")).toEqual([
      { name: "ขายได้", amount: "3500.00", quantity: null, unit: null, categoryId: 10, kind: "income" },
    ]);
  });

  it("keeps items without a price (to be approved) and drops filler", () => {
    expect(brief("หมู 500 บาท ผักบุ้ง 3 กำ ค่ะ")).toEqual([
      { name: "หมู", amount: "500.00", quantity: null, unit: null, categoryId: 21, kind: "expense" },
      { name: "ผักบุ้ง", amount: null, quantity: "3", unit: "กำ", categoryId: null, kind: "expense" },
    ]);
  });

  it("attaches a quantity written after the price", () => {
    expect(brief("หมู 500 บาท 2 กิโล")[0]).toMatchObject({ name: "หมู", amount: "500.00", quantity: "2", unit: "กก." });
  });

  it("reads yesterday and a store without ร้าน", () => {
    const result = parseQuickEntry("เมื่อวาน ข้าวมันไก่ ซื้อไก่ 3 ตัว 450", ctx);
    expect(result).toMatchObject({ storeId: 2, dayOffset: -1 });
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({ name: "ไก่", quantity: "3", unit: "ตัว", amount: "450.00" });
  });

  it("keeps a message it cannot read as one item without a price", () => {
    expect(brief("ลืมจดค่าขนส่ง")).toEqual([
      { name: "ลืมจดค่าขนส่ง", amount: null, quantity: null, unit: null, categoryId: null, kind: "expense" },
    ]);
  });
});
