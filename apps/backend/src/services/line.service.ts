// LINE notifications: connection settings, who receives them, the webhook that registers chats,
// the messages themselves, and the daily summary timer.
import * as lineRepository from "../repositories/line.repository";
import * as mediaService from "./media.service";
import type { LineSettings, RecipientType } from "../repositories/line.repository";
import * as quickEntriesRepository from "../repositories/quickEntries.repository";
import * as scoresRepository from "../repositories/scores.repository";
import * as storesRepository from "../repositories/stores.repository";
import * as storeClosuresService from "./storeClosures.service";
import type { ConnectBody, SettingsBody } from "../schemas/line.schema";
import * as reportsService from "./reports.service";
import * as auditService from "./audit.service";
import * as line from "./lineClient";
import type { AuthUser } from "./auth.service";
import { HttpError, notFound } from "../helpers/httpError";
import { fromSatang, toSatang } from "../helpers/money";

// ---------- dates in Thailand (UTC+7, no daylight saving) ----------

const pad = (n: number) => String(n).padStart(2, "0");

/** The calendar date and hour in Thailand at `now`. */
export function thailandClock(now: Date): { date: string; hour: number } {
  const d = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return { date: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`, hour: d.getUTCHours() };
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const thaiDate = new Intl.DateTimeFormat("th-TH", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const thaiShortDate = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", timeZone: "UTC" });
const formatDate = (iso: string) => thaiDate.format(new Date(`${iso}T00:00:00Z`));
const formatShortDate = (iso: string) => thaiShortDate.format(new Date(`${iso}T00:00:00Z`));
/** 0 = Sunday … 6 = Saturday, as stores.open_weekdays uses. */
const weekdayOf = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay();

/** "1234.50" → "1,234.5" (sign dropped; callers say กำไร/ขาดทุน). */
const baht = (amount: string) =>
  Math.abs(Number(amount)).toLocaleString("th-TH", { maximumFractionDigits: 2 });

// ---------- settings ----------

const isConnected = (s: LineSettings) => Boolean(s.channelSecret && s.channelAccessToken);

/** What the Settings page shows. Never includes the channel secret or access token. */
export async function getStatus() {
  const [s, recipients] = await Promise.all([lineRepository.getSettings(), lineRepository.listRecipients()]);
  return {
    connected: isConnected(s),
    botName: s.botName,
    botBasicId: s.botBasicId,
    addFriendUrl: s.botBasicId ? `https://line.me/R/ti/p/${encodeURIComponent(s.botBasicId)}` : null,
    notifyPending: s.notifyPending,
    dailySummary: s.dailySummary,
    summaryHour: s.summaryHour,
    summaryDay: s.summaryDay,
    summarySentOn: s.summarySentOn,
    reminder: s.reminder,
    reminderHour: s.reminderHour,
    schedulerSeenAt: s.schedulerSeenAt,
    recipients,
  };
}

const settingsSnapshot = (s: LineSettings) => ({
  notifyPending: s.notifyPending,
  dailySummary: s.dailySummary,
  summaryHour: s.summaryHour,
  summaryDay: s.summaryDay,
  reminder: s.reminder,
  reminderHour: s.reminderHour,
});

export async function updateSettings(body: SettingsBody, actor: AuthUser) {
  const before = await lineRepository.getSettings();
  const after = await lineRepository.saveSettings(body);
  await auditService.record(actor, {
    action: "update",
    entity: "line",
    entityId: 0,
    summary: "ตั้งค่าการแจ้งเตือน LINE",
    before: settingsSnapshot(before),
    after: settingsSnapshot(after),
  });
  return getStatus();
}

/** Checks the access token with LINE, then saves both keys. */
export async function connect(body: ConnectBody, actor: AuthUser) {
  let bot: line.BotInfo;
  try {
    bot = await line.getBotInfo(body.channelAccessToken);
  } catch (err) {
    if (err instanceof line.LineApiError && (err.status === 401 || err.status === 403)) {
      throw new HttpError(400, "LINE rejected the access token");
    }
    throw new HttpError(502, "Could not reach LINE");
  }
  const before = await lineRepository.getSettings();
  // Chats belong to one LINE account; the new account cannot message the old one's chats.
  if (before.botBasicId && before.botBasicId !== bot.basicId) await lineRepository.removeAllRecipients();
  await lineRepository.saveSettings({
    channelSecret: body.channelSecret,
    channelAccessToken: body.channelAccessToken,
    botName: bot.displayName,
    botBasicId: bot.basicId,
    appUrl: body.appUrl,
  });
  await auditService.record(actor, {
    action: before.botBasicId ? "update" : "create",
    entity: "line",
    entityId: 0,
    summary: `เชื่อมต่อ LINE ${bot.displayName} (${bot.basicId})`,
    after: { name: bot.displayName },
  });
  return getStatus();
}

/** Forgets the keys and every registered chat. */
export async function disconnect(actor: AuthUser) {
  const before = await lineRepository.getSettings();
  await lineRepository.saveSettings({ channelSecret: null, channelAccessToken: null, botName: null, botBasicId: null });
  await lineRepository.removeAllRecipients();
  await auditService.record(actor, {
    action: "delete",
    entity: "line",
    entityId: 0,
    summary: `ยกเลิกการเชื่อมต่อ LINE${before.botName ? ` ${before.botName}` : ""}`,
    before: before.botName ? { name: before.botName } : null,
  });
  return getStatus();
}

async function requireConnected(): Promise<LineSettings & { channelAccessToken: string }> {
  const s = await lineRepository.getSettings();
  if (!isConnected(s)) throw new HttpError(400, "LINE is not connected");
  return s as LineSettings & { channelAccessToken: string };
}

export async function quota() {
  const s = await requireConnected();
  try {
    return await line.quota(s.channelAccessToken);
  } catch {
    throw new HttpError(502, "Could not reach LINE");
  }
}

// ---------- recipients ----------

const typeLabel: Record<RecipientType, string> = { user: "ผู้ใช้", group: "กลุ่ม", room: "ห้องแชท" };
const recipientLabel = (r: { type: RecipientType; name: string | null }) => `${typeLabel[r.type]} ${r.name ?? "(ไม่มีชื่อ)"}`;

async function chatName(token: string, type: RecipientType, id: string) {
  if (type === "user") return line.userName(token, id);
  if (type === "group") return line.groupName(token, id);
  return null;
}

const TYPE_OF_PREFIX: Record<string, RecipientType> = { U: "user", C: "group", R: "room" };

/** Adds a chat by its LINE id (e.g. the admin's own user id from the LINE Developers console). It is turned on. */
export async function addRecipient(lineId: string, actor: AuthUser) {
  const s = await requireConnected();
  const type = TYPE_OF_PREFIX[lineId[0]!]!;
  const { recipient } = await lineRepository.upsertRecipient(lineId, type, await chatName(s.channelAccessToken, type, lineId));
  const updated = (await lineRepository.updateRecipient(recipient.id, { isEnabled: true }))!;
  await auditService.record(actor, {
    action: "create",
    entity: "line",
    entityId: updated.id,
    summary: `เพิ่มผู้รับแจ้งเตือน LINE: ${recipientLabel(updated)}`,
    after: { name: updated.name, isActive: true },
  });
  return updated;
}

export async function setRecipientEnabled(id: number, isEnabled: boolean, actor: AuthUser) {
  const before = await lineRepository.findRecipient(id);
  if (!before) throw notFound("Recipient");
  const after = (await lineRepository.updateRecipient(id, { isEnabled }))!;
  await auditService.record(actor, {
    action: "update",
    entity: "line",
    entityId: id,
    summary: `${isEnabled ? "เปิด" : "ปิด"}การแจ้งเตือน LINE: ${recipientLabel(after)}`,
    before: { name: before.name, isActive: before.isEnabled },
    after: { name: after.name, isActive: after.isEnabled },
  });
  return after;
}

export async function removeRecipient(id: number, actor: AuthUser) {
  const before = await lineRepository.findRecipient(id);
  if (!before || !(await lineRepository.removeRecipient(id))) throw notFound("Recipient");
  await auditService.record(actor, {
    action: "delete",
    entity: "line",
    entityId: id,
    summary: `ลบผู้รับแจ้งเตือน LINE: ${recipientLabel(before)}`,
    before: { name: before.name, isActive: before.isEnabled },
  });
}

// ---------- webhook ----------

interface WebhookEvent {
  type?: unknown;
  replyToken?: unknown;
  source?: { type?: unknown; userId?: unknown; groupId?: unknown; roomId?: unknown };
}

function chatOf(event: WebhookEvent): { id: string; type: RecipientType } | null {
  const s = event.source;
  const id = s?.type === "group" ? s.groupId : s?.type === "room" ? s.roomId : s?.type === "user" ? s.userId : null;
  return typeof id === "string" && /^[UCR][0-9a-f]{32}$/.test(id) ? { id, type: s!.type as RecipientType } : null;
}

const WELCOME_PENDING = 'เชื่อมต่อกับ POS-Lite แล้ว ✅\nให้ผู้ดูแลเปิด "รับแจ้งเตือน" ให้แชทนี้ในแอป (ตั้งค่า → แจ้งเตือน LINE)';
const WELCOME_ENABLED = "เชื่อมต่อกับ POS-Lite แล้ว ✅ แชทนี้จะได้รับแจ้งเตือน";

async function handleEvent(token: string, event: WebhookEvent) {
  const chat = chatOf(event);
  if (!chat) return;
  if (event.type === "unfollow" || event.type === "leave") {
    await lineRepository.disconnectRecipient(chat.id);
    return;
  }
  if (event.type !== "follow" && event.type !== "join" && event.type !== "message") return;
  // Ordinary chatting in a known chat is ignored: no database write, no reply.
  if (event.type === "message" && (await lineRepository.recipientExists(chat.id))) return;

  const { recipient } = await lineRepository.upsertRecipient(chat.id, chat.type, await chatName(token, chat.type, chat.id));
  if (typeof event.replyToken === "string") {
    await line.reply(token, event.replyToken, recipient.isEnabled ? WELCOME_ENABLED : WELCOME_PENDING).catch(() => undefined);
  }
}

/**
 * LINE calls this for follows, group invitations and messages. Only signed requests are accepted.
 * A chat that writes to the account is registered but receives nothing until an admin turns it on.
 */
export async function handleWebhook(rawBody: Buffer | undefined, signature: string | undefined, body: unknown) {
  const s = await lineRepository.getSettings();
  if (!isConnected(s)) throw new HttpError(404, "LINE is not connected");
  if (!rawBody || !line.verifySignature(s.channelSecret!, rawBody, signature)) throw new HttpError(401, "Invalid signature");
  const events = (body as { events?: unknown })?.events;
  if (!Array.isArray(events)) return;
  for (const event of events.slice(0, 100)) {
    try {
      await handleEvent(s.channelAccessToken!, event as WebhookEvent);
    } catch (err) {
      console.error("LINE webhook event failed", err);
    }
  }
}

// ---------- sending ----------

export interface SendResult {
  sent: number;
  failed: { name: string; error: string }[];
}

/** Pushes `text` to every enabled chat and remembers each chat's last success or error. */
async function sendToRecipients(s: LineSettings, text: string): Promise<SendResult> {
  if (!isConnected(s)) return { sent: 0, failed: [] };
  const recipients = await lineRepository.listActiveRecipients();
  const results = await Promise.all(
    recipients.map(async (r) => {
      try {
        await line.push(s.channelAccessToken!, r.lineId, text);
        await lineRepository.recordDelivery(r.id, null);
        return null;
      } catch (err) {
        const error = err instanceof line.LineApiError ? `${err.status || ""} ${err.message}`.trim() : "Send failed";
        await lineRepository.recordDelivery(r.id, error);
        return { name: r.name ?? r.lineId, error };
      }
    }),
  );
  const failed = results.filter((r) => r !== null);
  return { sent: recipients.length - failed.length, failed };
}

async function requireRecipients() {
  const s = await requireConnected();
  if ((await lineRepository.listActiveRecipients()).length === 0) throw new HttpError(400, "No LINE recipients are turned on");
  return s;
}

export async function sendTest(actor: AuthUser) {
  const s = await requireRecipients();
  return sendToRecipients(s, `✅ ทดสอบการแจ้งเตือนจาก POS-Lite\nส่งโดย ${actor.displayName}`);
}

/** Sends the summary of today (Thailand time) right away; the scheduled summary is not affected. */
export async function sendDailySummaryNow(now = new Date()) {
  const s = await requireRecipients();
  return sendToRecipients(s, await dailySummaryText(thailandClock(now).date, s.appUrl));
}

const signedProfit = (profit: string) => {
  const satang = toSatang(profit);
  if (satang > 0) return `✅ กำไร ${baht(profit)} บาท`;
  if (satang < 0) return `🔻 ขาดทุน ${baht(profit)} บาท`;
  return "➖ เท่าทุน 0 บาท";
};

/** Profit or loss of each store for `date`, the total, and how many items wait for review. */
export async function dailySummaryText(date: string, appUrl: string | null): Promise<string> {
  const [{ stores }, pending, openIds] = await Promise.all([
    reportsService.byStore({ from: date, to: date }),
    quickEntriesRepository.countPending(),
    openStoreIds(date, true),
  ]);
  const lines = [`📊 สรุปยอด ${formatDate(date)}`];
  if (stores.length === 0) lines.push("", "ยังไม่มีร้าน");
  let total = 0;
  for (const store of stores) {
    total += toSatang(store.profit);
    lines.push("", `🏪 ${store.storeName}`);
    // Every entry has an amount above zero, so zero income and expense means nothing was recorded.
    if (toSatang(store.income) === 0 && toSatang(store.expense) === 0) {
      lines.push(openIds.has(store.storeId) ? "⚠️ ยังไม่ได้บันทึกรายการ" : "🌙 วันหยุด");
    }
    lines.push(`รายรับ ${baht(store.income)} · ต้นทุน ${baht(store.totalCost)}`, signedProfit(store.profit));
  }
  if (stores.length > 1) lines.push("", `รวม ${stores.length} ร้าน: ${signedProfit(fromSatang(total))}`);
  if (pending > 0) lines.push("", `⏳ รอตรวจ ${pending} รายการ`);
  if (appUrl) lines.push("", `ดูในแอป: ${appUrl}/`);
  return lines.join("\n");
}

/**
 * Tells the enabled chats that a message left items for review. Never throws: the user's entry is
 * already saved, and a LINE problem must not turn that into an error.
 */
export async function notifyPending(input: {
  actor: AuthUser;
  storeName: string;
  date: string;
  items: { name: string; amount: string | null }[];
}) {
  try {
    const s = await lineRepository.getSettings();
    if (!isConnected(s) || !s.notifyPending || input.items.length === 0) return;
    const total = await quickEntriesRepository.countPending();
    const shown = input.items.slice(0, 10);
    const lines = [
      `⏳ มีรายการรอตรวจ ${input.items.length} รายการ`,
      `${input.actor.displayName} · ${input.storeName} · ${formatShortDate(input.date)}`,
      ...shown.map((i) => `• ${i.name}${i.amount ? ` ${baht(i.amount)} บาท` : " (ไม่มีราคา)"}`),
    ];
    if (input.items.length > shown.length) lines.push(`และอีก ${input.items.length - shown.length} รายการ`);
    if (total > input.items.length) lines.push(`รอตรวจทั้งหมด ${total} รายการ`);
    if (s.appUrl) lines.push(`ตรวจได้ที่ ${s.appUrl}/pending`);
    await sendToRecipients(s, lines.join("\n"));
  } catch (err) {
    console.error("LINE pending notification failed", err);
  }
}

/**
 * Stores open on `date`: the weekday is in their opening days and no closure (ปิดร้านวันนี้ or a
 * planned holiday) covers it.
 */
async function openStoreIds(date: string, includeInactive = false): Promise<Set<number>> {
  const [stores, closed] = await Promise.all([storesRepository.list(includeInactive), storeClosuresService.closedOn(date)]);
  const weekday = weekdayOf(date);
  return new Set(stores.filter((st) => st.openWeekdays.includes(weekday) && !closed.has(st.id)).map((st) => st.id));
}

interface MissingStore {
  id: number;
  name: string;
  hasExpense: boolean;
}

/**
 * Open stores (see openStoreIds) with no sales recorded yet for `date`. A store that only has
 * expenses is included too, since the day's sales are missing.
 */
async function missingStores(date: string): Promise<MissingStore[]> {
  const openIds = await openStoreIds(date);
  const open = (await storesRepository.list(false)).filter((st) => openIds.has(st.id));
  if (open.length === 0) return [];
  const { stores } = await reportsService.byStore({ from: date, to: date });
  const totals = new Map(stores.map((st) => [st.storeId, st]));
  return open.flatMap((st) => {
    const t = totals.get(st.id);
    if (t && toSatang(t.income) > 0) return [];
    return [{ id: st.id, name: st.name, hasExpense: Boolean(t && toSatang(t.expense) > 0) }];
  });
}

function reminderLines(date: string, missing: MissingStore[], appUrl: string | null): string {
  const lines = [
    `📝 อย่าลืมบันทึกของวันนี้ (${formatDate(date)})`,
    ...missing.map((st) => `• ${st.name}: ${st.hasExpense ? "มีรายจ่ายแล้ว แต่ยังไม่มียอดขาย" : "ยังไม่มีรายการเลย"}`),
  ];
  if (appUrl) lines.push("", `บันทึกได้ที่ ${appUrl}/record`, `ถ้าวันนี้ร้านปิด กด "ปิดร้านวันนี้" ที่ ${appUrl}/`);
  else lines.push("", 'ถ้าวันนี้ร้านปิด กด "ปิดร้านวันนี้" ในหน้าวันนี้ของแอป');
  return lines.join("\n");
}

/** `reminderLines`'s text, for `date`, or null when every open store already has sales. */
export async function reminderText(date: string, appUrl: string | null): Promise<string | null> {
  const missing = await missingStores(date);
  return missing.length === 0 ? null : reminderLines(date, missing, appUrl);
}

/**
 * Answers the reminder: a store's sales for `date` are now recorded, by whom, and their points
 * for the month. Never throws, like `notifyPending`.
 */
export async function notifyCaughtUp(input: { actor: AuthUser; storeName: string; date: string; points: number }) {
  try {
    const s = await lineRepository.getSettings();
    if (!isConnected(s) || !s.reminder) return;
    const lines = [
      `✅ อัปเดตยอดขายแล้ว: ${input.storeName} (${formatShortDate(input.date)})`,
      `โดย ${input.actor.displayName} +1 คะแนน (เดือนนี้ ${input.points} คะแนน)`,
    ];
    await sendToRecipients(s, lines.join("\n"));
  } catch (err) {
    console.error("LINE caught-up notification failed", err);
  }
}

// ---------- timer ----------

/**
 * Runs from a timer (every few minutes on a server, hourly on AWS). Sends the reminder and the daily
 * summary at most once per Thailand day each, at or after their hour. Safe to call any number of times.
 */
export async function runScheduledTasks(now = new Date()) {
  await lineRepository.markSchedulerSeen();
  const s = await lineRepository.getSettings();
  const clock = thailandClock(now);
  // The reminder goes first: at the same hour, "please record" reads better before the summary.
  const reminder = await runReminder(s, clock);
  const dailySummary = await runDailySummary(s, clock);
  // Not LINE, but the same hourly timer: delete uploaded files nothing uses any more.
  const media = await mediaService.removeUnused(now).catch((err: unknown) => {
    console.error("media clean-up failed", err);
    return { removed: 0, failed: true };
  });
  return { reminder, dailySummary, media };
}

type Clock = { date: string; hour: number };

async function runReminder(s: LineSettings, { date, hour }: Clock) {
  if (!isConnected(s) || !s.reminder) return { status: "off" as const };
  if (hour < s.reminderHour) return { status: "not-yet" as const };
  // Checked once a day: whatever was recorded by then decides, so it never nags twice.
  if (!(await lineRepository.claimReminder(date))) return { status: "already-checked" as const };
  const missing = await missingStores(date);
  if (missing.length === 0) return { status: "all-recorded" as const };
  const result = await sendToRecipients(s, reminderLines(date, missing, s.appUrl));
  // Only a reminder someone received can be answered (and earn a point).
  if (result.sent > 0) await scoresRepository.markReminded(missing.map((st) => st.id), date);
  return { status: "sent" as const, ...result };
}

async function runDailySummary(s: LineSettings, { date, hour }: Clock) {
  if (!isConnected(s) || !s.dailySummary) return { status: "off" as const };
  if (hour < s.summaryHour) return { status: "not-yet" as const };
  if (!(await lineRepository.claimDailySummary(date))) return { status: "already-sent" as const };
  const day = s.summaryDay === "yesterday" ? addDays(date, -1) : date;
  return { status: "sent" as const, ...(await sendToRecipients(s, await dailySummaryText(day, s.appUrl))) };
}
