import * as quickEntriesRepository from "../repositories/quickEntries.repository";
import type { NewItem, QuickEntryItem } from "../repositories/quickEntries.repository";
import * as categoriesRepository from "../repositories/categories.repository";
import * as storesRepository from "../repositories/stores.repository";
import type { ApproveBody } from "../schemas/quickEntries.schema";
import { categoryMatcher, keywordKey, parseQuickEntry, type ParseContext } from "./quickEntryParser";
import * as categoriesService from "./categories.service";
import * as storesService from "./stores.service";
import * as transactionsService from "./transactions.service";
import * as lineService from "./line.service";
import type { AuthUser } from "./auth.service";
import { HttpError, notFound } from "../helpers/httpError";
import { toSatang } from "../helpers/money";

async function parseContext(): Promise<ParseContext> {
  const [stores, categories, keywords] = await Promise.all([
    storesRepository.list(false),
    categoriesRepository.list(false),
    quickEntriesRepository.listKeywords(),
  ]);
  return { stores, categories, keywords };
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Parses the message; nothing is saved. The app shows this while the user types. */
export async function preview(message: string, today: string) {
  const ctx = await parseContext();
  const result = parseQuickEntry(message, ctx);
  const names = new Map(ctx.categories.map((c) => [c.id, categoryPath(c, ctx.categories)]));
  return {
    storeId: result.storeId,
    date: addDays(today, result.dayOffset),
    items: result.items.map((item) => ({
      ...item,
      categoryName: item.categoryId ? (names.get(item.categoryId) ?? null) : null,
      /** Recorded straight away when saved; otherwise it waits for an admin. */
      ready: item.amount !== null && item.categoryId !== null,
    })),
  };
}

function categoryPath(c: { name: string; parentId: number | null }, all: { id: number; name: string }[]) {
  const parent = c.parentId ? all.find((p) => p.id === c.parentId) : undefined;
  return parent ? `${parent.name} › ${c.name}` : c.name;
}

/** Unit price when it divides exactly into satang (500 บาท / 2 กก. = 250), otherwise null. */
function unitPriceOf(amount: string, quantity: string | null): string | null {
  if (!quantity) return null;
  const perUnit = toSatang(amount) / Number(quantity);
  if (!Number.isInteger(perUnit) || perUnit <= 0) return null;
  return (perUnit / 100).toFixed(2);
}

/** Records one pending item as a transaction. The item must still be pending. */
async function record(item: QuickEntryItem, fields: NewItem & { amount: string; categoryId: number }, actor: AuthUser) {
  if (!(await quickEntriesRepository.claim(item.id))) throw new HttpError(409, "Item is no longer pending");
  try {
    const transaction = await transactionsService.create(
      {
        storeId: item.storeId,
        date: item.date,
        categoryId: fields.categoryId,
        amount: fields.amount,
        note: fields.name || null,
        quantity: fields.quantity,
        unit: fields.quantity ? fields.unit : null,
        unitPrice: unitPriceOf(fields.amount, fields.quantity),
        supplier: null,
        channel: null,
        customerCount: null,
        paymentMethod: null,
      },
      actor,
    );
    await quickEntriesRepository.finish(item.id, transaction.id, actor.id, { ...fields, kind: transaction.kind });
    return transaction;
  } catch (err) {
    await quickEntriesRepository.release(item.id);
    throw err;
  }
}

/**
 * Saves the message. Items with a price and a recognised category become entries right away;
 * the others stay pending until an admin approves or dismisses them. Nothing is thrown away.
 */
export async function create(
  { allowDuplicate, ...input }: { message: string; storeId: number; date: string; allowDuplicate?: boolean },
  actor: AuthUser,
) {
  const store = await storesService.requireExisting(input.storeId);
  if (!store.isActive) throw new HttpError(400, "Store is closed");
  const parsed = parseQuickEntry(input.message, await parseContext()).items;
  // Nothing is saved (not even the message) when an item that would be recorded looks like a saved entry.
  if (!allowDuplicate) {
    await transactionsService.rejectDuplicates(
      parsed.flatMap((item) =>
        item.amount !== null && item.categoryId !== null
          ? [{ storeId: input.storeId, date: input.date, categoryId: item.categoryId, amount: item.amount }]
          : [],
      ),
    );
  }
  const items: NewItem[] = parsed.length
    ? parsed
    : [{ sourceText: input.message, name: input.message, kind: "expense", amount: null, quantity: null, unit: null, categoryId: null }];

  const { entryId } = await quickEntriesRepository.create({ ...input, userId: actor.id }, items);
  for (const item of await quickEntriesRepository.listByEntry(entryId)) {
    if (item.amount !== null && item.categoryId !== null) {
      await record(item, { ...item, amount: item.amount, categoryId: item.categoryId }, actor);
    }
  }
  const saved = await quickEntriesRepository.listByEntry(entryId);
  const pendingItems = saved.filter((i) => i.status === "pending");
  if (pendingItems.length) {
    await lineService.notifyPending({ actor, storeName: store.name, date: input.date, items: pendingItems });
  }
  return {
    items: saved,
    recorded: saved.filter((i) => i.status === "recorded").length,
    pending: saved.filter((i) => i.status === "pending").length,
  };
}

/** Pending items, each with a suggested category (words learned since the message may now match). */
export async function listPending() {
  const [items, ctx] = await Promise.all([quickEntriesRepository.listPending(), parseContext()]);
  const match = categoryMatcher(ctx);
  return items.map((item) => ({
    ...item,
    suggestedCategoryId: item.categoryId ?? match(item.kind, item.name),
  }));
}

export const countPending = () => quickEntriesRepository.countPending();

async function requirePending(id: number) {
  const item = await quickEntriesRepository.findItem(id);
  if (!item) throw notFound("Item");
  if (item.status !== "pending") throw new HttpError(409, "Item is no longer pending");
  return item;
}

export async function approve(id: number, body: ApproveBody, actor: AuthUser) {
  const item = await requirePending(id);
  const category = await categoriesService.requireExisting(body.categoryId);
  const transaction = await record(
    item,
    {
      sourceText: item.sourceText,
      name: body.name,
      kind: category.kind,
      amount: body.amount,
      quantity: body.quantity,
      unit: body.unit,
      categoryId: category.id,
    },
    actor,
  );
  if (body.remember && keywordKey(body.name)) {
    await quickEntriesRepository.saveKeyword(body.name.replace(/\s+/g, " "), category.kind, category.id, actor.id);
  }
  return transaction;
}

export async function dismiss(id: number, actor: AuthUser) {
  await requirePending(id);
  if (!(await quickEntriesRepository.dismiss(id, actor.id))) throw new HttpError(409, "Item is no longer pending");
}

export const listKeywords = () => quickEntriesRepository.listKeywords();

export async function removeKeyword(id: number) {
  if (!(await quickEntriesRepository.removeKeyword(id))) throw notFound("Keyword");
}
