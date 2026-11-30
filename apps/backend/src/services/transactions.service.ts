import * as transactionsRepository from "../repositories/transactions.repository";
import type { Transaction, TransactionInput } from "../repositories/transactions.repository";
import type { TransactionBody } from "../schemas/transactions.schema";
import * as categoriesService from "./categories.service";
import * as storesService from "./stores.service";
import * as auditService from "./audit.service";
import type { AuthUser } from "./auth.service";
import { notFound } from "../helpers/httpError";

export const list = (filter: { storeId?: number; from: string; to: string }) =>
  transactionsRepository.list(filter);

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

export async function create(body: TransactionBody, actor: AuthUser) {
  const id = await transactionsRepository.create(await toInput(body), actor.id);
  const transaction = await requireTransaction(id);
  await auditService.record(actor, {
    action: "create",
    entity: "transaction",
    entityId: id,
    storeId: transaction.storeId,
    summary: summarize(transaction),
    after: snapshot(transaction),
  });
  return transaction;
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
