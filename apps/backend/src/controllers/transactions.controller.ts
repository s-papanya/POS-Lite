import type { RequestHandler } from "express";
import { idParam } from "../schemas/common.schema";
import { duplicateFlag, transactionBatchBody, transactionBody, transactionListQuery } from "../schemas/transactions.schema";
import * as transactionsService from "../services/transactions.service";
import { currentUser } from "../middlewares/auth";

export const list: RequestHandler = async (req, res) => {
  const filter = transactionListQuery.parse(req.query);
  res.json({ transactions: await transactionsService.list(filter) });
};

export const suggestions: RequestHandler = async (_req, res) => {
  res.json(await transactionsService.suggestions());
};

export const get: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  res.json({ transaction: await transactionsService.requireTransaction(id) });
};

export const create: RequestHandler = async (req, res) => {
  const body = transactionBody.parse(req.body);
  const { allowDuplicate } = duplicateFlag.parse(req.body);
  const transaction = await transactionsService.create(body, currentUser(res), { rejectDuplicates: !allowDuplicate });
  res.status(201).json({ transaction });
};

export const createMany: RequestHandler = async (req, res) => {
  const body = transactionBatchBody.parse(req.body);
  const { allowDuplicate } = duplicateFlag.parse(req.body);
  const transactions = await transactionsService.createMany(body, currentUser(res), { rejectDuplicates: !allowDuplicate });
  res.status(201).json({ transactions });
};

export const update: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  const body = transactionBody.parse(req.body);
  res.json({ transaction: await transactionsService.update(id, body, currentUser(res)) });
};

export const remove: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  await transactionsService.remove(id, currentUser(res));
  res.status(204).end();
};
