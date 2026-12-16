// LINE notifications. LINE's API is replaced by a fake that records every call, so nothing real is
// contacted; requests to the app itself still go through the real fetch.
import { createHmac, randomBytes } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { pool } from "../src/configs/db";
import { dailySummaryText, reminderText, runScheduledTasks, thailandClock } from "../src/services/line.service";
import { handler } from "../src/lambda";
import { addEntry, addFixedCost, categoryId, createStore, createUser, resetDatabase, testPassword } from "./helpers";
import { startApi, type Api } from "./http";

const PASSWORD = testPassword();
// Shaped like LINE's keys, generated per run.
const SECRET = randomBytes(16).toString("hex");
const TOKEN = randomBytes(40).toString("base64url");
const lineId = (prefix: "U" | "C" | "R") => prefix + randomBytes(16).toString("hex");

let api: Api;
let admin: string;
let mom: string;
let storeId: number;

interface LineCall {
  method: string;
  path: string;
  auth: string | null;
  body: any;
}
let lineCalls: LineCall[];
/** Status LINE answers for a push to a given chat id (default 200). */
let pushStatus: Map<string, number>;
let tokenValid: boolean;

const realFetch = globalThis.fetch;

function fakeLine(url: string, init: RequestInit = {}): Response {
  const { pathname } = new URL(url);
  const body = init.body ? JSON.parse(String(init.body)) : null;
  const auth = new Headers(init.headers).get("authorization");
  lineCalls.push({ method: init.method ?? "GET", path: pathname, auth, body });
  const json = (status: number, data: unknown) => new Response(JSON.stringify(data), { status });

  if (!tokenValid) return json(401, { message: "Authentication failed" });
  if (pathname === "/v2/bot/info") return json(200, { userId: "Ubot", basicId: "@123abcde", displayName: "ร้านเรา" });
  if (pathname.startsWith("/v2/bot/profile/")) return json(200, { displayName: "แม่" });
  if (pathname.endsWith("/summary")) return json(200, { groupName: "กลุ่มร้าน" });
  if (pathname === "/v2/bot/message/quota") return json(200, { type: "limited", value: 300 });
  if (pathname === "/v2/bot/message/quota/consumption") return json(200, { totalUsage: 12 });
  if (pathname === "/v2/bot/message/reply") return json(200, {});
  if (pathname === "/v2/bot/message/push") {
    const status = pushStatus.get(body.to) ?? 200;
    return status === 200 ? json(200, {}) : json(status, { message: "You have reached your monthly limit." });
  }
  return json(404, { message: "Not found" });
}

const pushes = () => lineCalls.filter((c) => c.path === "/v2/bot/message/push");
const replies = () => lineCalls.filter((c) => c.path === "/v2/bot/message/reply");

beforeAll(async () => {
  api = await startApi();
});

afterAll(async () => {
  await api.close();
  await pool.end();
});

beforeEach(async () => {
  lineCalls = [];
  pushStatus = new Map();
  tokenValid = true;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    return url.startsWith("https://api.line.me/") ? fakeLine(url, init) : realFetch(input, init);
  });
  await resetDatabase();
  await createUser("owner", PASSWORD, "admin");
  await createUser("mom", PASSWORD, "member");
  admin = await api.login("owner", PASSWORD);
  mom = await api.login("mom", PASSWORD);
  storeId = await createStore("ร้านก๋วยเตี๋ยว");
});

afterEach(() => {
  vi.restoreAllMocks();
});

const connect = () =>
  api.call("PUT", "/line/connection", { channelSecret: SECRET, channelAccessToken: TOKEN, appUrl: "https://shop.example" }, admin);

/** Posts a webhook body signed like LINE does (or with the given signature). */
async function webhook(events: unknown[], signature?: string) {
  const body = JSON.stringify({ destination: "Ubot", events });
  return api.callRaw("POST", "/line/webhook", body, {
    "content-type": "application/json",
    "x-line-signature": signature ?? createHmac("sha256", SECRET).update(body).digest("base64"),
  });
}

const follow = (userId: string) => ({ type: "follow", replyToken: "r-follow", source: { type: "user", userId } });

/** Registers a chat through the webhook and turns it on. */
async function enabledRecipient(id = lineId("U")) {
  await webhook([follow(id)]);
  const recipient = (await api.call("GET", "/line", undefined, admin)).json.recipients.find((r: any) => r.lineId === id);
  expect((await api.call("PATCH", `/line/recipients/${recipient.id}`, { isEnabled: true }, admin)).status).toBe(200);
  return id;
}

describe("connecting", () => {
  it("is admin only", async () => {
    expect((await api.call("GET", "/line", undefined, mom)).status).toBe(403);
    expect((await connect().then(() => api.call("PUT", "/line/connection", {}, mom))).status).toBe(403);
  });

  it("checks the token with LINE and never returns the keys", async () => {
    tokenValid = false;
    expect((await connect()).status).toBe(400);
    expect((await api.call("GET", "/line", undefined, admin)).json.connected).toBe(false);

    tokenValid = true;
    const res = await connect();
    expect(res.status).toBe(200);
    expect(res.json).toMatchObject({ connected: true, botName: "ร้านเรา", botBasicId: "@123abcde", addFriendUrl: "https://line.me/R/ti/p/%40123abcde" });
    expect(lineCalls[lineCalls.length - 1]).toMatchObject({ path: "/v2/bot/info", auth: `Bearer ${TOKEN}` });
    const status = JSON.stringify((await api.call("GET", "/line", undefined, admin)).json);
    expect(status).not.toContain(SECRET);
    expect(status).not.toContain(TOKEN);
    const { rows } = await pool.query(`SELECT summary, after::text FROM audit_logs WHERE entity = 'line'`);
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toContain(TOKEN);
  });

  it("rejects keys that are not shaped like LINE's", async () => {
    expect((await api.call("PUT", "/line/connection", { channelSecret: "nope", channelAccessToken: TOKEN }, admin)).status).toBe(400);
    expect((await api.call("PUT", "/line/connection", { channelSecret: SECRET, channelAccessToken: "x" }, admin)).status).toBe(400);
  });

  it("disconnecting forgets the keys and the registered chats", async () => {
    await connect();
    await enabledRecipient();
    const res = await api.call("DELETE", "/line/connection", undefined, admin);
    expect(res.json).toMatchObject({ connected: false, recipients: [] });
    const { rows } = await pool.query(`SELECT channel_secret, channel_access_token FROM line_settings`);
    expect(rows[0]).toEqual({ channel_secret: null, channel_access_token: null });
  });

  it("shows the monthly message quota", async () => {
    await connect();
    expect((await api.call("GET", "/line/quota", undefined, admin)).json).toEqual({ limit: 300, used: 12 });
  });
});

describe("webhook", () => {
  it("is refused before LINE is connected, and without a valid signature", async () => {
    expect((await webhook([follow(lineId("U"))])).status).toBe(404);
    await connect();
    expect((await webhook([follow(lineId("U"))], "bad")).status).toBe(401);
    expect((await webhook([follow(lineId("U"))], createHmac("sha256", "other").update("{}").digest("base64"))).status).toBe(401);
    expect((await api.call("GET", "/line", undefined, admin)).json.recipients).toEqual([]);
  });

  it("accepts LINE's empty verification request", async () => {
    await connect();
    expect((await webhook([])).status).toBe(200);
  });

  it("registers a new friend switched off, and replies once", async () => {
    await connect();
    const id = lineId("U");
    expect((await webhook([follow(id)])).status).toBe(200);
    const [recipient] = (await api.call("GET", "/line", undefined, admin)).json.recipients;
    expect(recipient).toMatchObject({ lineId: id, type: "user", name: "แม่", isEnabled: false, isConnected: true });
    expect(replies()).toHaveLength(1);
    expect(replies()[0]!.body.messages[0].text).toContain("ให้ผู้ดูแลเปิด");

    // Chatting afterwards costs nothing: no reply, no lookup.
    lineCalls = [];
    await webhook([{ type: "message", replyToken: "r2", source: { type: "user", userId: id }, message: { type: "text", text: "สวัสดี" } }]);
    expect(lineCalls).toEqual([]);
  });

  it("registers a group it is invited to, and marks chats that leave", async () => {
    await connect();
    const group = lineId("C");
    await webhook([{ type: "join", replyToken: "r", source: { type: "group", groupId: group } }]);
    let [recipient] = (await api.call("GET", "/line", undefined, admin)).json.recipients;
    expect(recipient).toMatchObject({ lineId: group, type: "group", name: "กลุ่มร้าน", isConnected: true });

    await webhook([{ type: "leave", source: { type: "group", groupId: group } }]);
    [recipient] = (await api.call("GET", "/line", undefined, admin)).json.recipients;
    expect(recipient.isConnected).toBe(false);
  });

  it("an admin can add a chat by id; it is switched on", async () => {
    await connect();
    const id = lineId("U");
    const res = await api.call("POST", "/line/recipients", { lineId: id }, admin);
    expect(res.status).toBe(201);
    expect(res.json.recipient).toMatchObject({ lineId: id, name: "แม่", isEnabled: true });
    expect((await api.call("POST", "/line/recipients", { lineId: "U123" }, admin)).status).toBe(400);
  });
});

describe("sending", () => {
  it("a test message goes only to chats that are switched on, and failures are reported", async () => {
    await connect();
    expect((await api.call("POST", "/line/test", {}, admin)).status).toBe(400); // nobody switched on

    const on = await enabledRecipient();
    const broken = await enabledRecipient();
    await webhook([follow(lineId("U"))]); // registered but off
    pushStatus.set(broken, 429);

    const res = await api.call("POST", "/line/test", {}, admin);
    expect(res.json).toEqual({ sent: 1, failed: [{ name: "แม่", error: "429 You have reached your monthly limit." }] });
    expect(pushes().map((p) => p.body.to).sort()).toEqual([on, broken].sort());
    const { recipients } = (await api.call("GET", "/line", undefined, admin)).json;
    expect(recipients.find((r: any) => r.lineId === broken).lastError).toContain("429");
    expect(recipients.find((r: any) => r.lineId === on).lastSentAt).not.toBeNull();
  });

  it("a quick-entry message with unknown items notifies the admins", async () => {
    await connect();
    const to = await enabledRecipient();
    lineCalls = [];
    const res = await api.call("POST", "/quick-entries", { message: "ซื้อไก่ 2 กิโล 500 บาท", storeId, date: "2026-12-01" }, mom);
    expect(res.json).toMatchObject({ pending: 1 });
    expect(pushes()).toHaveLength(1);
    expect(pushes()[0]!.body.to).toBe(to);
    const text: string = pushes()[0]!.body.messages[0].text;
    expect(text).toContain("มีรายการรอตรวจ 1 รายการ");
    expect(text).toContain("mom · ร้านก๋วยเตี๋ยว");
    expect(text).toContain("• ไก่ 500 บาท");
    expect(text).toContain("https://shop.example/pending");
  });

  it("no notification when it is switched off, and a LINE failure never fails the entry", async () => {
    await connect();
    const to = await enabledRecipient();
    await api.call("PUT", "/line/settings", { notifyPending: false, dailySummary: false, summaryHour: 21, summaryDay: "today" }, admin);
    lineCalls = [];
    await api.call("POST", "/quick-entries", { message: "ซื้อไก่ 500 บาท", storeId, date: "2026-12-01" }, mom);
    expect(pushes()).toEqual([]);

    await api.call("PUT", "/line/settings", { notifyPending: true, dailySummary: false, summaryHour: 21, summaryDay: "today" }, admin);
    pushStatus.set(to, 500);
    const res = await api.call("POST", "/quick-entries", { message: "ซื้อไก่ 500 บาท", storeId, date: "2026-12-01" }, mom);
    expect(res.status).toBe(201);
  });
});

describe("daily summary", () => {
  // 2026-11-10 21:00 in Thailand.
  const at = (hourInThailand: number, day = "2026-11-10") => new Date(Date.parse(`${day}T00:00:00Z`) + (hourInThailand - 7) * 3_600_000);

  it("shows each store's profit or loss, the total, and items waiting for review", async () => {
    const coffee = await createStore("ร้านกาแฟ");
    await createStore("ร้านว่าง");
    await addEntry(storeId, "2026-11-10", await categoryId("ยอดขาย", "income"), "5200");
    await addEntry(storeId, "2026-11-10", await categoryId("วัตถุดิบ"), "3100");
    await addEntry(coffee, "2026-11-10", await categoryId("วัตถุดิบ"), "300.50");
    await addFixedCost({ storeId, period: "daily", amount: "100", startDate: "2026-11-01" });
    await api.call("POST", "/quick-entries", { message: "ซื้อไก่ 500 บาท", storeId, date: "2026-11-10" }, mom);

    const text = await dailySummaryText("2026-11-10", "https://shop.example");
    expect(text).toContain("📊 สรุปยอด");
    expect(text).toContain("🏪 ร้านก๋วยเตี๋ยว\nรายรับ 5,200 · ต้นทุน 3,200\n✅ กำไร 2,000 บาท");
    expect(text).toContain("🏪 ร้านกาแฟ\nรายรับ 0 · ต้นทุน 300.5\n🔻 ขาดทุน 300.5 บาท");
    expect(text).toContain("🏪 ร้านว่าง\n⚠️ ยังไม่ได้บันทึกรายการ");
    expect(text).toContain("รวม 3 ร้าน: ✅ กำไร 1,699.5 บาท");
    expect(text).toContain("⏳ รอตรวจ 1 รายการ");
    expect(text).toContain("ดูในแอป: https://shop.example/");
  });

  it("goes out once a day, at or after the chosen hour", async () => {
    await connect();
    await enabledRecipient();
    const summary = async (now: Date) => (await runScheduledTasks(now)).dailySummary;
    expect(await summary(at(22))).toEqual({ status: "off" });

    await api.call("PUT", "/line/settings", { notifyPending: true, dailySummary: true, summaryHour: 21, summaryDay: "today" }, admin);
    lineCalls = [];
    expect(await summary(at(20))).toEqual({ status: "not-yet" });
    expect(await summary(at(21))).toMatchObject({ status: "sent", sent: 1 });
    expect(await summary(at(22))).toEqual({ status: "already-sent" });
    expect(pushes()).toHaveLength(1);
    expect(pushes()[0]!.body.messages[0].text).toContain("10 พ.ย. 2569");

    // Next day, a missed hour is caught up by the next run.
    expect(await summary(at(23, "2026-11-11"))).toMatchObject({ status: "sent" });
    const { rows } = await pool.query(`SELECT summary_sent_on, scheduler_seen_at FROM line_settings`);
    expect(rows[0].summary_sent_on).toBe("2026-11-11");
    expect(rows[0].scheduler_seen_at).not.toBeNull();
  });

  it("a morning summary covers the day before", async () => {
    await connect();
    await enabledRecipient();
    await api.call("PUT", "/line/settings", { notifyPending: true, dailySummary: true, summaryHour: 7, summaryDay: "yesterday" }, admin);
    lineCalls = [];
    expect((await runScheduledTasks(at(7, "2026-11-11"))).dailySummary).toMatchObject({ status: "sent" });
    expect(pushes()[0]!.body.messages[0].text).toContain("10 พ.ย. 2569");
  });

  it("the Lambda runs it when EventBridge Scheduler calls with the task payload", async () => {
    const result = await handler({ task: "scheduled-tasks" }, {});
    expect(result.statusCode).toBe(200);
    expect(JSON.parse(result.body!)).toEqual({ reminder: { status: "off" }, dailySummary: { status: "off" }, media: { removed: 0 } });
  });

  it("settings are validated", async () => {
    const bad = { notifyPending: true, dailySummary: true, summaryHour: 24, summaryDay: "today" };
    expect((await api.call("PUT", "/line/settings", bad, admin)).status).toBe(400);
    expect((await api.call("PUT", "/line/settings", { ...bad, summaryHour: 8, summaryDay: "tomorrow" }, admin)).status).toBe(400);
  });
});

describe("opening days and the forgot-to-record reminder", () => {
  // 2026-11-08 is a Sunday, 2026-11-09 a Monday.
  const at = (hourInThailand: number, day: string) => new Date(Date.parse(`${day}T00:00:00Z`) + (hourInThailand - 7) * 3_600_000);
  const closedOnSunday = [1, 2, 3, 4, 5, 6];

  async function setOpenDays(id: number, openWeekdays: number[]) {
    const res = await api.call("PATCH", `/stores/${id}`, { openWeekdays }, admin);
    expect(res.status).toBe(200);
    return res.json.store;
  }

  it("stores keep their opening weekdays (every day by default), sorted and without repeats", async () => {
    expect((await api.call("GET", "/stores", undefined, mom)).json.stores[0].openWeekdays).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect((await setOpenDays(storeId, [6, 1, 1, 3])).openWeekdays).toEqual([1, 3, 6]);
    expect((await api.call("PATCH", `/stores/${storeId}`, { openWeekdays: [7] }, admin)).status).toBe(400);
    expect((await api.call("PATCH", `/stores/${storeId}`, { openWeekdays: [1] }, mom)).status).toBe(403);
  });

  it("lists open stores without sales, and says when only expenses were recorded", async () => {
    const coffee = await createStore("ร้านกาแฟ");
    const done = await createStore("ร้านเสร็จแล้ว");
    await addEntry(coffee, "2026-11-09", await categoryId("วัตถุดิบ"), "200");
    await addEntry(done, "2026-11-09", await categoryId("ยอดขาย", "income"), "900");

    const text = await reminderText("2026-11-09", "https://shop.example");
    expect(text).toContain("📝 อย่าลืมบันทึกของวันนี้");
    expect(text).toContain("• ร้านก๋วยเตี๋ยว: ยังไม่มีรายการเลย");
    expect(text).toContain("• ร้านกาแฟ: มีรายจ่ายแล้ว แต่ยังไม่มียอดขาย");
    expect(text).not.toContain("ร้านเสร็จแล้ว");
    expect(text).toContain("https://shop.example/record");
  });

  it("stays quiet on a store's day off, even with a purchase recorded that day", async () => {
    await setOpenDays(storeId, closedOnSunday);
    await addEntry(storeId, "2026-11-08", await categoryId("วัตถุดิบ"), "1500"); // stock bought on Sunday
    expect(await reminderText("2026-11-08", null)).toBeNull();
    expect(await reminderText("2026-11-09", null)).toContain("ร้านก๋วยเตี๋ยว: ยังไม่มีรายการเลย");
  });

  it("the daily summary says วันหยุด instead of warning on a day off", async () => {
    await setOpenDays(storeId, closedOnSunday);
    const sunday = await dailySummaryText("2026-11-08", null);
    expect(sunday).toContain("🏪 ร้านก๋วยเตี๋ยว\n🌙 วันหยุด");
    expect(sunday).not.toContain("ยังไม่ได้บันทึก");
    expect(await dailySummaryText("2026-11-09", null)).toContain("⚠️ ยังไม่ได้บันทึกรายการ");
  });

  it("a purchase on a day off does not make it an open day for wages", async () => {
    // Per-day wages only on open days = days with income. Sunday's purchase is just that day's cost.
    await setOpenDays(storeId, closedOnSunday);
    await addFixedCost({ storeId, period: "daily", amount: "400", openDaysOnly: true, startDate: "2026-11-01" });
    await addEntry(storeId, "2026-11-08", await categoryId("วัตถุดิบ"), "1500");
    await addEntry(storeId, "2026-11-09", await categoryId("ยอดขาย", "income"), "3000");
    const days = (await api.call("GET", `/reports/daily?from=2026-11-08&to=2026-11-09&storeId=${storeId}`, undefined, mom)).json.days;
    expect(days).toMatchObject([
      { date: "2026-11-08", income: "0.00", expense: "1500.00", fixedCost: "0.00", profit: "-1500.00" },
      { date: "2026-11-09", income: "3000.00", expense: "0.00", fixedCost: "400.00", profit: "2600.00" },
    ]);
  });

  it("is checked once a day at the chosen hour, and only sent when something is missing", async () => {
    await connect();
    await enabledRecipient();
    const settings = { notifyPending: true, dailySummary: false, summaryHour: 21, summaryDay: "today" };
    await api.call("PUT", "/line/settings", { ...settings, reminder: true, reminderHour: 20 }, admin);
    expect((await api.call("GET", "/line", undefined, admin)).json).toMatchObject({ reminder: true, reminderHour: 20 });
    lineCalls = [];
    const reminder = async (now: Date) => (await runScheduledTasks(now)).reminder;

    expect(await reminder(at(19, "2026-11-09"))).toEqual({ status: "not-yet" });
    expect(await reminder(at(20, "2026-11-09"))).toMatchObject({ status: "sent", sent: 1 });
    expect(await reminder(at(21, "2026-11-09"))).toEqual({ status: "already-checked" });
    expect(pushes()).toHaveLength(1);
    expect(pushes()[0]!.body.messages[0].text).toContain("ร้านก๋วยเตี๋ยว: ยังไม่มีรายการเลย");

    await addEntry(storeId, "2026-11-10", await categoryId("ยอดขาย", "income"), "100");
    expect(await reminder(at(20, "2026-11-10"))).toEqual({ status: "all-recorded" });
    await setOpenDays(storeId, closedOnSunday);
    expect(await reminder(at(20, "2026-11-15"))).toEqual({ status: "all-recorded" }); // a Sunday
    expect(pushes()).toHaveLength(1);
  });
});

describe("answering the reminder: อัปเดตยอดขายแล้ว and +1 คะแนน", () => {
  // 2026-11-09 is a Monday; every store opens every day by default.
  const at = (hourInThailand: number, day: string) => new Date(Date.parse(`${day}T00:00:00Z`) + (hourInThailand - 7) * 3_600_000);
  let sales: number;
  let chat: string;

  beforeEach(async () => {
    sales = await categoryId("ยอดขาย", "income");
    await connect();
    chat = await enabledRecipient();
    const settings = { notifyPending: true, dailySummary: false, summaryHour: 21, summaryDay: "today", reminder: true, reminderHour: 20 };
    expect((await api.call("PUT", "/line/settings", settings, admin)).status).toBe(200);
    lineCalls = [];
  });

  const remind = async (day: string) => (await runScheduledTasks(at(20, day))).reminder;
  const entry = (cookie: string, body: object) =>
    api.call("POST", "/transactions", { storeId, date: "2026-11-09", categoryId: sales, amount: "500", ...body }, cookie);
  const pointsOf = async (username: string) =>
    (await api.call("GET", "/users", undefined, admin)).json.users.find((u: any) => u.username === username).monthlyPoints;
  const texts = () => pushes().map((p) => p.body.messages[0].text as string);

  it("tells LINE who recorded the reminded store, and gives them one point", async () => {
    expect(await remind("2026-11-09")).toMatchObject({ status: "sent", sent: 1 });
    lineCalls = [];

    expect((await entry(mom, {})).status).toBe(201);
    expect(texts()).toEqual(["✅ อัปเดตยอดขายแล้ว: ร้านก๋วยเตี๋ยว (9 พ.ย.)\nโดย mom +1 คะแนน (เดือนนี้ 1 คะแนน)"]);
    expect(pushes()[0]!.body.to).toBe(chat);
    expect(await pointsOf("mom")).toBe(1);
    expect(await pointsOf("owner")).toBe(0);
    const { rows } = await pool.query(`SELECT u.username FROM recording_reminders r JOIN users u ON u.id = r.resolved_by`);
    expect(rows).toEqual([{ username: "mom" }]);

    // Later sales the same day, by anyone, neither count nor notify again.
    lineCalls = [];
    expect((await entry(admin, { amount: "80" })).status).toBe(201);
    expect(pushes()).toHaveLength(0);
    expect(await pointsOf("owner")).toBe(0);
  });

  it("adds up over the month, one point per reminded store and day", async () => {
    const coffee = await createStore("ร้านกาแฟ");
    await remind("2026-11-09");
    await remind("2026-11-10");
    lineCalls = [];
    await entry(mom, {});
    await entry(mom, { storeId: coffee });
    await entry(mom, { date: "2026-11-10" });
    expect(texts().map((t) => t.split("\n")[1])).toEqual([
      "โดย mom +1 คะแนน (เดือนนี้ 1 คะแนน)",
      "โดย mom +1 คะแนน (เดือนนี้ 2 คะแนน)",
      "โดย mom +1 คะแนน (เดือนนี้ 3 คะแนน)",
    ]);
    expect(await pointsOf("mom")).toBe(3);
    // Points count in the month they are earned, whatever day was caught up.
    const { rows } = await pool.query(`SELECT month FROM user_scores`);
    expect(rows).toEqual([{ month: thailandClock(new Date()).date.slice(0, 7) }]);
  });

  it("counts sales saved as several rows once, and expenses not at all", async () => {
    await remind("2026-11-09");
    lineCalls = [];
    const rows = [
      { categoryId: await categoryId("วัตถุดิบ"), amount: "120" },
      { categoryId: sales, amount: "300" },
      { categoryId: sales, amount: "200" },
    ];
    expect((await api.call("POST", "/transactions/batch", { storeId, date: "2026-11-09", items: [rows[0]] }, mom)).status).toBe(201);
    expect(pushes()).toHaveLength(0);
    expect((await api.call("POST", "/transactions/batch", { storeId, date: "2026-11-09", items: rows.slice(1) }, mom)).status).toBe(201);
    expect(pushes()).toHaveLength(1);
    expect(await pointsOf("mom")).toBe(1);
  });

  it("counts an entry edited into sales, or onto the reminded day", async () => {
    const coffee = await createStore("ร้านกาแฟ");
    await remind("2026-11-09");
    lineCalls = [];
    const expense = (await entry(mom, { categoryId: await categoryId("วัตถุดิบ") })).json.transaction;
    const nextDay = (await entry(mom, { storeId: coffee, date: "2026-11-11" })).json.transaction;
    expect(pushes()).toHaveLength(0);

    const edit = (t: any, body: object) =>
      api.call("PUT", `/transactions/${t.id}`, { storeId: t.storeId, date: t.date, categoryId: t.categoryId, amount: t.amount, ...body }, admin);
    expect((await edit(expense, { categoryId: sales })).status).toBe(200);
    expect((await edit(nextDay, { date: "2026-11-09" })).status).toBe(200);
    expect(texts().map((t) => t.split("\n")[0])).toEqual([
      "✅ อัปเดตยอดขายแล้ว: ร้านก๋วยเตี๋ยว (9 พ.ย.)",
      "✅ อัปเดตยอดขายแล้ว: ร้านกาแฟ (9 พ.ย.)",
    ]);
    expect(await pointsOf("owner")).toBe(2);
  });

  it("gives nothing for days no reminder reached anyone", async () => {
    // No reminder at all for the 11th.
    await entry(mom, { date: "2026-11-11" });
    // The reminder for the 9th could not be delivered.
    pushStatus.set(chat, 429);
    expect(await remind("2026-11-09")).toMatchObject({ status: "sent", sent: 0 });
    pushStatus.clear();
    lineCalls = [];
    await entry(mom, {});
    expect(pushes()).toHaveLength(0);
    expect(await pointsOf("mom")).toBe(0);
  });

  it("still scores, but stays quiet in LINE, once the reminder is switched off", async () => {
    await remind("2026-11-09");
    const settings = { notifyPending: true, dailySummary: false, summaryHour: 21, summaryDay: "today", reminder: false, reminderHour: 20 };
    await api.call("PUT", "/line/settings", settings, admin);
    lineCalls = [];
    expect((await entry(mom, {})).status).toBe(201);
    expect(pushes()).toHaveLength(0);
    expect(await pointsOf("mom")).toBe(1);
  });
});
