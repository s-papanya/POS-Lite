// Store closures: "ปิดร้านวันนี้" and planned holidays, and how the LINE reminder and summary use them.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "../src/configs/db";
import { dailySummaryText, reminderText } from "../src/services/line.service";
import { createStore, createUser, resetDatabase, testPassword } from "./helpers";
import { startApi, type Api } from "./http";

const PASSWORD = testPassword();
let api: Api;
let admin: string;
let mom: string;
let noodles: number;
let coffee: number;

beforeAll(async () => {
  api = await startApi();
});

afterAll(async () => {
  await api.close();
  await pool.end();
});

beforeEach(async () => {
  await resetDatabase();
  await createUser("owner", PASSWORD, "admin");
  await createUser("mom", PASSWORD, "member");
  admin = await api.login("owner", PASSWORD);
  mom = await api.login("mom", PASSWORD);
  noodles = await createStore("ร้านก๋วยเตี๋ยว");
  coffee = await createStore("ร้านกาแฟ");
});

const close = (cookie: string, body: Record<string, unknown>) => api.call("POST", "/store-closures", body, cookie);
const list = async (from: string, to: string, extra = "") =>
  (await api.call("GET", `/store-closures?from=${from}&to=${to}${extra}`, undefined, mom)).json.closures;

describe("store closures", () => {
  it("a member can close a store for today and reopen it; both are in the activity log", async () => {
    const res = await close(mom, { storeIds: [noodles], startDate: "2026-11-09", endDate: "2026-11-09", note: "ไปงานบวช" });
    expect(res.status).toBe(201);
    const [closure] = res.json.closures;
    expect(closure).toMatchObject({ storeId: noodles, storeName: "ร้านก๋วยเตี๋ยว", startDate: "2026-11-09", endDate: "2026-11-09", note: "ไปงานบวช", createdByName: "mom" });

    expect((await api.call("DELETE", `/store-closures/${closure.id}`, undefined, mom)).status).toBe(204);
    expect(await list("2026-11-01", "2026-11-30")).toEqual([]);
    const { rows } = await pool.query(`SELECT action, summary FROM audit_logs WHERE entity = 'store' ORDER BY id`);
    expect(rows).toEqual([
      { action: "create", summary: 'ร้าน "ร้านก๋วยเตี๋ยว" ปิด 2026-11-09 (ไปงานบวช)' },
      { action: "delete", summary: 'ร้าน "ร้านก๋วยเตี๋ยว" ปิด 2026-11-09 (ไปงานบวช)' },
    ]);
  });

  it("closes several stores at once for a holiday, and lists closures that overlap a range", async () => {
    const res = await close(admin, { storeIds: [noodles, coffee, coffee], startDate: "2027-04-13", endDate: "2027-04-15", note: "สงกรานต์" });
    expect(res.json.closures).toHaveLength(2);
    expect(await list("2027-04-15", "2027-04-20")).toHaveLength(2);
    expect(await list("2027-04-16", "2027-04-20")).toEqual([]);
    expect(await list("2027-04-01", "2027-04-30", `&storeId=${coffee}`)).toMatchObject([{ storeId: coffee }]);
  });

  it("rejects bad ranges and unknown stores", async () => {
    expect((await close(mom, { storeIds: [noodles], startDate: "2026-11-10", endDate: "2026-11-09" })).status).toBe(400);
    expect((await close(mom, { storeIds: [], startDate: "2026-11-09", endDate: "2026-11-09" })).status).toBe(400);
    expect((await close(mom, { storeIds: [noodles], startDate: "2026-01-01", endDate: "2027-12-31" })).status).toBe(400);
    expect((await close(mom, { storeIds: [999], startDate: "2026-11-09", endDate: "2026-11-09" })).status).toBe(404);
    expect((await api.call("DELETE", "/store-closures/999", undefined, mom)).status).toBe(404);
    expect((await api.call("POST", "/store-closures", { storeIds: [noodles], startDate: "2026-11-09", endDate: "2026-11-09" })).status).toBe(401);
  });

  it("the reminder skips a closed store and the summary calls the day วันหยุด", async () => {
    // 2026-11-09 is a Monday; both stores open every day.
    expect(await reminderText("2026-11-09", null)).toContain("ร้านก๋วยเตี๋ยว");
    await close(mom, { storeIds: [noodles], startDate: "2026-11-09", endDate: "2026-11-09" });

    const text = await reminderText("2026-11-09", "https://shop.example");
    expect(text).not.toContain("ร้านก๋วยเตี๋ยว");
    expect(text).toContain("• ร้านกาแฟ: ยังไม่มีรายการเลย");
    expect(text).toContain('ถ้าวันนี้ร้านปิด กด "ปิดร้านวันนี้" ที่ https://shop.example/');

    const summary = await dailySummaryText("2026-11-09", null);
    expect(summary).toContain("🏪 ร้านก๋วยเตี๋ยว\n🌙 วันหยุด");
    expect(summary).toContain("🏪 ร้านกาแฟ\n⚠️ ยังไม่ได้บันทึกรายการ");

    // Every store closed: nothing to remind about.
    await close(mom, { storeIds: [coffee], startDate: "2026-11-01", endDate: "2026-11-30" });
    expect(await reminderText("2026-11-09", null)).toBeNull();
  });
});
