import type { RequestHandler } from "express";
import { dateRangeQuery, idParam } from "../schemas/common.schema";
import { transactionBody } from "../schemas/transactions.schema";
import * as transactionsService from "../services/transactions.service";
import { currentUser } from "../middlewares/auth";

export const list: RequestHandler = async (req, res) => {
  const filter = dateRangeQuery.parse(req.query);
  res.json({ transactions: await transactionsService.list(filter) });
};

export const get: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  res.json({ transaction: await transactionsService.requireTransaction(id) });
};

export const create: RequestHandler = async (req, res) => {
  const body = transactionBody.parse(req.body);
  const transaction = await transactionsService.create(body, currentUser(res).id);
  res.status(201).json({ transaction });
};

export const update: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  const body = transactionBody.parse(req.body);
  res.json({ transaction: await transactionsService.update(id, body) });
};

export const remove: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  await transactionsService.remove(id);
  res.status(204).end();
};
