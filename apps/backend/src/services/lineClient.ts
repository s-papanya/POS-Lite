// Minimal client for the LINE Messaging API (https://developers.line.biz/en/reference/messaging-api/).
// Uses Node's fetch; no SDK. Every call has a short timeout so a slow LINE server never holds up
// the app (on Lambda the whole request has 15 s).
import { createHmac, timingSafeEqual } from "node:crypto";

const API = "https://api.line.me";
const TIMEOUT_MS = 5000;
/** LINE's limit for one text message. */
const MAX_TEXT = 5000;

export class LineApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function call<T>(token: string, method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(API + path, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    throw new LineApiError(0, err instanceof Error && err.name === "TimeoutError" ? "LINE did not answer in time" : "Could not reach LINE");
  }
  const text = await res.text();
  let data: unknown = {};
  try {
    if (text) data = JSON.parse(text);
  } catch {
    // e.g. an HTML error page from a proxy; the status code is enough.
  }
  if (!res.ok) {
    const message = (data as { message?: unknown }).message;
    throw new LineApiError(res.status, typeof message === "string" ? message : `HTTP ${res.status}`);
  }
  return data as T;
}

const textMessage = (text: string) => ({
  type: "text",
  text: text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT - 1)}…` : text,
});

export interface BotInfo {
  userId: string;
  basicId: string;
  displayName: string;
}

/** Also checks that the access token is valid (401 otherwise). */
export const getBotInfo = (token: string) => call<BotInfo>(token, "GET", "/v2/bot/info");

/** Sends a text to a user, group or room id. Counts toward the monthly message quota. */
export const push = (token: string, to: string, text: string) =>
  call(token, "POST", "/v2/bot/message/push", { to, messages: [textMessage(text)] });

/** Answers a webhook event. Free (does not count toward the quota); the token is single-use. */
export const reply = (token: string, replyToken: string, text: string) =>
  call(token, "POST", "/v2/bot/message/reply", { replyToken, messages: [textMessage(text)] });

/** Display name of a person who is a friend of the account, or null if LINE will not say. */
export async function userName(token: string, userId: string): Promise<string | null> {
  try {
    return (await call<{ displayName: string }>(token, "GET", `/v2/bot/profile/${encodeURIComponent(userId)}`)).displayName;
  } catch {
    return null;
  }
}

export async function groupName(token: string, groupId: string): Promise<string | null> {
  try {
    return (await call<{ groupName: string }>(token, "GET", `/v2/bot/group/${encodeURIComponent(groupId)}/summary`)).groupName;
  } catch {
    return null;
  }
}

/** Messages allowed this month (null = no limit) and messages used so far. */
export async function quota(token: string): Promise<{ limit: number | null; used: number }> {
  const [limit, used] = await Promise.all([
    call<{ type: "none" | "limited"; value?: number }>(token, "GET", "/v2/bot/message/quota"),
    call<{ totalUsage: number }>(token, "GET", "/v2/bot/message/quota/consumption"),
  ]);
  return { limit: limit.type === "limited" ? (limit.value ?? 0) : null, used: used.totalUsage };
}

/** True when `signature` (the X-Line-Signature header) is the HMAC-SHA256 of the body with the channel secret. */
export function verifySignature(channelSecret: string, body: Buffer, signature: string | undefined): boolean {
  if (!signature) return false;
  const expected = createHmac("sha256", channelSecret).update(body).digest();
  const given = Buffer.from(signature, "base64");
  return given.length === expected.length && timingSafeEqual(given, expected);
}
