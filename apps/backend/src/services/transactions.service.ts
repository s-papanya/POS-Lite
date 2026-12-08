import * as transactionsRepository from "../repositories/transactions.repository";
import type { DuplicateKey, Transaction, TransactionFilter, TransactionInput } from "../repositories/transactions.repository";
import type { TransactionBatchBody, TransactionBody } from "../schemas/transactions.schema";
import * as categoriesService from "./categories.service";
import * as storesService from "./stores.service";
import * as auditService from "./audit.service";
import * as scoresService from "./scores.service";
import type { AuthUser } from "./auth.service";
import { HttpError, notFound } from "../helpers/httpError";

export const list = (filter: TransactionFilter) => transactionsRepository.list(filter);

export const suggestions = () => transactionsRepository.suggestions();

async function toInput(body: TransactionBody): Promise<TransactionInput> {
  await storesService.requireExisting(body.storeId);
  const category = await categoriesService.requireExisting(body.categoryId);
  return { ...body, kind: category.kind };
}

export async function requireTransaction(id: number) {
  const transaction = await transactionsRepository.findById(id);
  if (!transaction) throw notFound("Transaction");
  return transaction;
}

const summarize = (t: Transaction) =>
  `${t.kind === "income" ? "รายรับ" : "รายจ่าย"} ${t.categoryName} ${Number(t.amount).toLocaleString("th-TH")} บาท · วันที่ ${t.date}`;

/** The fields worth keeping in the activity log (no derived names that can change later). */
const snapshot = ({ createdAt, createdByName, updatedAt, updatedByName, ...rest }: Transaction) => rest;

/**
 * Throws 409 "Possible duplicate" (with the matching saved entries) when any key looks like an entry
 * that is already saved. Only saved entries are compared, never the new ones with each other.
 */
export async function rejectDuplicates(keys: DuplicateKey[]) {
  const duplicates = await transactionsRepository.findSimilar(keys);
  if (duplicates.length) throw new HttpError(409, "Possible duplicate", { duplicates });
}

interface CreateOptions {
  /** Refuse an entry that looks like a saved one (the app's forms); internal callers leave it off. */
  rejectDuplicates?: boolean;
}

export async function create(body: TransactionBody, actor: AuthUser, options: CreateOptions = {}) {
  const input = await toInput(body);
  if (options.rejectDuplicates) await rejectDuplicates([input]);
  const id = await transactionsRepository.create(input, actor.id);
  const transaction = await requireTransaction(id);
  await auditService.record(actor, {
    action: "create",
    entity: "transaction",
    entityId: id,
    storeId: transaction.storeId,
    summary: summarize(transaction),
    after: snapshot(transaction),
  });
  await scoresService.onEntrySaved(transaction, actor);
  return transaction;
}

/** Several entries for one store and date (the "หลายรายการ" form); all are saved or none. */
export async function createMany(body: TransactionBatchBody, actor: AuthUser, options: CreateOptions = {}) {
  await storesService.requireExisting(body.storeId);
  const inputs: TransactionInput[] = [];
  for (const item of body.items) {
    const category = await categoriesService.requireExisting(item.categoryId);
    inputs.push({ ...item, storeId: body.storeId, date: body.date, kind: category.kind });
  }
  if (options.rejectDuplicates) await rejectDuplicates(inputs);
  const ids = await transactionsRepository.createMany(inputs, actor.id);
  const transactions: Transaction[] = [];
  for (const id of ids) {
    const transaction = await requireTransaction(id);
    transactions.push(transaction);
    await auditService.record(actor, {
      action: "create",
      entity: "transaction",
      entityId: id,
      storeId: transaction.storeId,
      summary: summarize(transaction),
      after: snapshot(transaction),
    });
    await scoresService.onEntrySaved(transaction, actor);
  }
  return transactions;
}

export async function update(id: number, body: TransactionBody, actor: AuthUser) {
  const before = await requireTransaction(id);
  const updated = await transactionsRepository.update(id, await toInput(body), actor.id);
  if (!updated) throw notFound("Transaction");
  const after = await requireTransaction(id);
  await auditService.record(actor, {
    action: "update",
    entity: "transaction",
    entityId: id,
    storeId: after.storeId,
    summary: summarize(after),
    before: snapshot(before),
    after: snapshot(after),
  });
  await scoresService.onEntrySaved(after, actor);
  return after;
}

export async function remove(id: number, actor: AuthUser) {
  const before = await requireTransaction(id);
  if (!(await transactionsRepository.remove(id))) throw notFound("Transaction");
  await auditService.record(actor, {
    action: "delete",
    entity: "transaction",
    entityId: id,
    storeId: before.storeId,
    summary: summarize(before),
    before: snapshot(before),
  });
}
