import * as transactionsRepository from "../repositories/transactions.repository";
import type { TransactionInput } from "../repositories/transactions.repository";
import type { TransactionBody } from "../schemas/transactions.schema";
import * as categoriesService from "./categories.service";
import * as storesService from "./stores.service";
import { notFound } from "../helpers/httpError";

export const list = (filter: { storeId?: number; from: string; to: string }) =>
  transactionsRepository.list(filter);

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

export async function create(body: TransactionBody, userId: number) {
  const id = await transactionsRepository.create(await toInput(body), userId);
  return requireTransaction(id);
}

export async function update(id: number, body: TransactionBody) {
  const updated = await transactionsRepository.update(id, await toInput(body));
  if (!updated) throw notFound("Transaction");
  return requireTransaction(id);
}

export async function remove(id: number) {
  if (!(await transactionsRepository.remove(id))) throw notFound("Transaction");
}
