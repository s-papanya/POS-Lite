// Turns a free-text message such as
//   "วันนี้ลงทุนร้านก๋วยเตี๋ยวซื้อหมู 2 กิโล 500 บาท ไก่ 2 กิโล 500 บาท"
// into items (name, quantity, unit, amount) and guesses each item's category.
// Rule-based on purpose: no network calls, the same text always gives the same result, and
// anything it is not sure about is left without a category so a person decides.
// Pure functions only (no database), so it is easy to test.

import type { Kind } from "../repositories/categories.repository";

export interface ParserCategory {
  id: number;
  name: string;
  kind: Kind;
  parentId: number | null;
}

export interface ParserKeyword {
  keyword: string;
  kind: Kind;
  categoryId: number;
}

export interface ParseContext {
  /** Active stores, to recognise "ร้านก๋วยเตี๋ยว" in the message. */
  stores: { id: number; name: string }[];
  /** Active categories (top-level and subcategories). */
  categories: ParserCategory[];
  /** Words learned from earlier approvals. */
  keywords: ParserKeyword[];
}

export interface ParsedItem {
  /** The part of the message this item came from. */
  sourceText: string;
  /** Item name, e.g. "หมู". May be empty when the message had only a number. */
  name: string;
  kind: Kind;
  /** Decimal string like "500.00", or null when no price was found. */
  amount: string | null;
  quantity: string | null;
  unit: string | null;
  /** Recognised category, or null when nothing matched (the item then waits for approval). */
  categoryId: number | null;
}

export interface ParseResult {
  /** Store named in the message, if any. */
  storeId: number | null;
  /** Days relative to today named in the message: 0 (วันนี้ / nothing), -1 (เมื่อวาน), -2 (เมื่อวานซืน). */
  dayOffset: number;
  items: ParsedItem[];
}

const THAI_LETTER = "\\u0E01-\\u0E4E";

/** Quantity units as people type them → the unit stored on the entry. */
const UNITS: [string, string][] = [
  ["กิโลกรัม", "กก."], ["กิโล", "กก."], ["ก.ก.", "กก."], ["กก.", "กก."], ["กก", "กก."], ["kg", "กก."],
  ["ขีด", "ขีด"], ["กรัม", "กรัม"], ["gm", "กรัม"], ["g", "กรัม"], ["ลิตร", "ลิตร"],
  ["แพ็ค", "แพ็ค"], ["แพ็ก", "แพ็ค"], ["แพค", "แพ็ค"], ["แพก", "แพ็ค"],
  ["กระป๋อง", "กระป๋อง"], ["กระสอบ", "กระสอบ"], ["กล่อง", "กล่อง"], ["ตะกร้า", "ตะกร้า"],
  ["ถุง", "ถุง"], ["ลัง", "ลัง"], ["ขวด", "ขวด"], ["ฟอง", "ฟอง"], ["แผง", "แผง"], ["ถัง", "ถัง"],
  ["ชิ้น", "ชิ้น"], ["อัน", "อัน"], ["ห่อ", "ห่อ"], ["มัด", "มัด"], ["ลูก", "ลูก"], ["ตัว", "ตัว"],
  ["หัว", "หัว"], ["กำ", "กำ"], ["ซอง", "ซอง"], ["โหล", "โหล"], ["ถาด", "ถาด"], ["หวี", "หวี"],
  ["เข่ง", "เข่ง"], ["ก้อน", "ก้อน"], ["แท่ง", "แท่ง"], ["ม้วน", "ม้วน"], ["ใบ", "ใบ"],
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const UNIT_PATTERN = [...UNITS]
  .sort((a, b) => b[0].length - a[0].length)
  .map(([u]) => escape(u))
  .join("|");
const MONEY_PATTERN = `บาท|บ\\.|บ(?![${THAI_LETTER}])|฿|\\.-`;
// "1,500" (thousands separators) or "2.5".
const NUMBER_PATTERN = "\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?";
const TOKEN = new RegExp(`(${NUMBER_PATTERN})\\s*(?:(${UNIT_PATTERN})|(${MONEY_PATTERN}))?`, "gi");

const DATE_WORDS: [string, number][] = [
  ["เมื่อวานซืน", -2],
  ["เมื่อวาน", -1],
  ["วันนี้", 0],
];
const TIME_WORDS = ["เมื่อวานซืน", "เมื่อวาน", "วันนี้", "เมื่อเช้า", "ตอนเช้า", "ตอนเที่ยง", "ตอนเย็น", "ตอนบ่าย"];

/** Words that only connect the sentence; removed from the start of an item name. */
const LEADING_FILLERS = [
  "ลงทุน", "ซื้อของ", "ซื้อ", "จ่าย", "แล้วก็", "แล้ว", "และ", "กับ", "ก็", "ไป", "อีก", "เพิ่ม", "ได้",
  "ค่ะ", "คะ", "ครับ", "นะ",
];
/** Removed from the end of an item name ("หมู 2 กิโล เป็นเงิน 500" → "หมู"). */
const TRAILING_FILLERS = [
  "ค่ะ", "คะ", "ครับ", "นะ", "จ้า", "จ้ะ", "เป็นเงิน", "ราคา", "รวม", "ทั้งหมด", "เงิน", "หนัก", "ละ",
];
/** An income item starts with one of these. */
const INCOME_PREFIXES = ["ขายได้", "ยอดขาย", "รายรับ", "รับเงิน", "ได้เงิน", "ขาย"];
const SALES_PREFIXES = ["ขายได้", "ยอดขาย", "ขาย"];

/** Thai digits → Arabic digits. */
const arabicDigits = (s: string) => s.replace(/[๐-๙]/g, (d) => String(d.charCodeAt(0) - 0x0e50));

/** Comparison key for names: lower case, no spaces. */
export const keywordKey = (s: string) => arabicDigits(s).toLowerCase().replace(/\s+/g, "");

const PUNCTUATION = /^[\s,.:;+\-–—*•·/()[\]"'!?=]+|[\s,.:;+\-–—*•·/()[\]"'!?=]+$/g;

function stripFillers(name: string): string {
  let s = name.replace(PUNCTUATION, "");
  for (let changed = true; changed; ) {
    changed = false;
    for (const w of LEADING_FILLERS) {
      if (s.startsWith(w) && s.length > w.length) {
        s = s.slice(w.length).replace(PUNCTUATION, "");
        changed = true;
      }
    }
    for (const w of TRAILING_FILLERS) {
      if (s.endsWith(w) && s.length > w.length) {
        s = s.slice(0, -w.length).replace(PUNCTUATION, "");
        changed = true;
      }
    }
  }
  // A name made only of fillers ("ค่ะ") is no name at all.
  if (LEADING_FILLERS.includes(s) || TRAILING_FILLERS.includes(s)) return "";
  return s.replace(/\s+/g, " ").trim();
}

/** "ร้านก๋วยเตี๋ยว" → "ก๋วยเตี๋ยว", so both spellings match. */
const storeKey = (name: string) => keywordKey(name).replace(/^ร้าน/, "");

function findStore(message: string, stores: ParseContext["stores"]): { id: number; key: string } | null {
  const text = keywordKey(message);
  let best: { id: number; key: string } | null = null;
  for (const store of stores) {
    const key = storeKey(store.name);
    if (key.length >= 2 && text.includes(key) && (!best || key.length > best.key.length)) {
      best = { id: store.id, key };
    }
  }
  return best;
}

/** Removes the store name ("ร้านก๋วยเตี๋ยว") and time words from a piece of text. */
function removeContextWords(text: string, storeName: string | null): string {
  let s = text;
  for (const w of TIME_WORDS) s = s.split(w).join(" ");
  if (storeName) {
    // Match the store name ignoring spaces, with or without "ร้าน" in front.
    const chars = [...storeName].map(escape).join("\\s*");
    s = s.replace(new RegExp(`(?:ร้าน\\s*)?${chars}`, "gi"), " ");
  }
  return s;
}

function money(raw: string): string | null {
  const n = raw.replace(/,/g, "");
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(n) || Number(n) <= 0) return null;
  return Number(n).toFixed(2);
}

function quantity(raw: string): string | null {
  const n = raw.replace(/,/g, "");
  if (!/^\d{1,9}(\.\d{1,3})?$/.test(n) || Number(n) <= 0) return null;
  return String(Number(n));
}

interface Draft {
  start: number;
  end: number;
  name: string;
  quantity: string | null;
  unit: string | null;
  amount: string | null;
}

const hasLetters = (s: string) => /[\p{L}]/u.test(s);

/** Splits one line of the message into raw items. */
function splitSegment(segment: string): Draft[] {
  const drafts: Draft[] = [];
  let draft: Draft = { start: 0, end: 0, name: "", quantity: null, unit: null, amount: null };
  let cursor = 0;

  const close = (end: number) => {
    draft.end = end;
    drafts.push(draft);
    draft = { start: end, end, name: "", quantity: null, unit: null, amount: null };
  };

  for (const m of segment.matchAll(TOKEN)) {
    const index = m.index;
    const before = segment.slice(cursor, index);
    const [token, number, unit] = m;
    const tokenEnd = index + token.length;

    if (unit !== undefined) {
      const canonical = UNITS.find(([u]) => u.toLowerCase() === unit.toLowerCase())?.[1] ?? unit;
      const last = drafts[drafts.length - 1];
      if (!hasLetters(before) && !hasLetters(draft.name) && draft.quantity === null && last && last.quantity === null) {
        // "หมู 500 บาท 2 กิโล": the quantity after a price belongs to that item.
        last.quantity = quantity(number!);
        last.unit = canonical;
        last.end = tokenEnd;
        draft.start = tokenEnd;
      } else {
        if (draft.quantity !== null && hasLetters(before)) close(index - before.length);
        draft.name += before;
        draft.quantity = quantity(number!);
        draft.unit = canonical;
      }
    } else {
      draft.name += before;
      draft.amount = money(number!);
      close(tokenEnd);
    }
    cursor = tokenEnd;
  }

  draft.name += segment.slice(cursor);
  if (hasLetters(draft.name) || draft.quantity !== null) close(segment.length);
  return drafts.map((d) => ({ ...d, start: Math.max(0, d.start) }));
}

/** Returns a function that guesses the category of an item name (null when unsure). */
export function categoryMatcher(ctx: ParseContext) {
  type Candidate = { key: string; categoryId: number; learned: boolean; exactOnly: boolean };
  const byKind: Record<Kind, Candidate[]> = { income: [], expense: [] };

  for (const k of ctx.keywords) {
    byKind[k.kind].push({ key: keywordKey(k.keyword), categoryId: k.categoryId, learned: true, exactOnly: false });
  }
  for (const c of ctx.categories) {
    const add = (key: string, exactOnly: boolean) =>
      key && byKind[c.kind].push({ key: keywordKey(key), categoryId: c.id, learned: false, exactOnly });
    add(c.name, false);
    for (const part of c.name.split("/")) {
      add(part, false);
      // "ค่าแก๊ส" also matches "แก๊ส", but only exactly: "น้ำ" must not catch "น้ำปลา".
      if (part.startsWith("ค่า")) add(part.slice(3), true);
    }
  }

  const salesCategory =
    ctx.categories.find((c) => c.kind === "income" && c.parentId === null && c.name === "ยอดขาย") ??
    ctx.categories.find((c) => c.kind === "income" && c.parentId === null && c.name.includes("ขาย"));

  return (kind: Kind, name: string): number | null => {
    const key = keywordKey(name);
    if (!key) return null;
    const candidates = byKind[kind];
    // Learned words win over category names; exact matches win over prefixes ("หมูสับ" → หมู).
    const exact = candidates.find((c) => c.learned && c.key === key) ?? candidates.find((c) => c.key === key);
    if (exact) return exact.categoryId;
    let best: Candidate | null = null;
    for (const c of candidates) {
      if (c.exactOnly || c.key.length < 2 || !key.startsWith(c.key)) continue;
      if (!best || c.key.length > best.key.length || (c.key.length === best.key.length && c.learned && !best.learned)) {
        best = c;
      }
    }
    if (best) return best.categoryId;
    if (kind === "income" && salesCategory && SALES_PREFIXES.some((p) => key.startsWith(p))) return salesCategory.id;
    return null;
  };
}

export function parseQuickEntry(message: string, ctx: ParseContext): ParseResult {
  const text = arabicDigits(message);
  const store = findStore(text, ctx.stores);
  const storeName = store ? (ctx.stores.find((s) => s.id === store.id)!.name.replace(/^ร้าน\s*/, "")) : null;
  const dayOffset = DATE_WORDS.find(([w]) => text.includes(w))?.[1] ?? 0;
  const matchCategory = categoryMatcher(ctx);

  const items: ParsedItem[] = [];
  // Lines, semicolons and commas (but not "1,500") separate items.
  for (const segment of text.split(/[\n\r;]+|,(?!\d{3})/)) {
    const cleaned = removeContextWords(segment, storeName);
    for (const d of splitSegment(cleaned)) {
      const name = stripFillers(d.name);
      const sourceText = cleaned.slice(d.start, d.end).replace(/\s+/g, " ").trim();
      if (!name && d.amount === null && d.quantity === null) continue;
      const kind: Kind = INCOME_PREFIXES.some((p) => keywordKey(name).startsWith(p)) ? "income" : "expense";
      items.push({
        sourceText: sourceText || name,
        name,
        kind,
        amount: d.amount,
        quantity: d.quantity,
        unit: d.quantity !== null ? d.unit : null,
        categoryId: matchCategory(kind, name),
      });
    }
  }

  return { storeId: store?.id ?? null, dayOffset, items };
}
