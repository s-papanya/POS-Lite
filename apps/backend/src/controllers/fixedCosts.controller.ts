import type { RequestHandler } from "express";
import { idParam } from "../schemas/common.schema";
import { fixedCostBody, listFixedCostsQuery } from "../schemas/fixedCosts.schema";
import * as fixedCostsService from "../services/fixedCosts.service";

export const list: RequestHandler = async (req, res) => {
  const { storeId } = listFixedCostsQuery.parse(req.query);
  res.json({ fixedCosts: await fixedCostsService.list(storeId) });
};

export const create: RequestHandler = async (req, res) => {
  const body = fixedCostBody.parse(req.body);
  res.status(201).json({ fixedCost: await fixedCostsService.create(body) });
};

export const update: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  const body = fixedCostBody.parse(req.body);
  res.json({ fixedCost: await fixedCostsService.update(id, body) });
};

export const remove: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  await fixedCostsService.remove(id);
  res.status(204).end();
};
