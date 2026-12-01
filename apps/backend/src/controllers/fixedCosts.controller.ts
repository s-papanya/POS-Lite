import type { RequestHandler } from "express";
import { idParam } from "../schemas/common.schema";
import { fixedCostBody, listFixedCostsQuery } from "../schemas/fixedCosts.schema";
import * as fixedCostsService from "../services/fixedCosts.service";
import * as auditService from "../services/audit.service";
import { currentUser } from "../middlewares/auth";

type FixedCost = Awaited<ReturnType<typeof fixedCostsService.requireFixedCost>>;
const summarize = (f: FixedCost) => `ค่าใช้จ่ายประจำ "${f.name}" (${f.categoryName})`;

export const list: RequestHandler = async (req, res) => {
  const { storeId } = listFixedCostsQuery.parse(req.query);
  res.json({ fixedCosts: await fixedCostsService.list(storeId) });
};

export const create: RequestHandler = async (req, res) => {
  const body = fixedCostBody.parse(req.body);
  const fixedCost = await fixedCostsService.create(body);
  await auditService.record(currentUser(res), {
    action: "create", entity: "fixed_cost", entityId: fixedCost.id, storeId: fixedCost.storeId,
    summary: summarize(fixedCost), after: fixedCost,
  });
  res.status(201).json({ fixedCost });
};

export const update: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  const body = fixedCostBody.parse(req.body);
  const before = await fixedCostsService.requireFixedCost(id);
  const fixedCost = await fixedCostsService.update(id, body);
  await auditService.record(currentUser(res), {
    action: "update", entity: "fixed_cost", entityId: id, storeId: fixedCost.storeId,
    summary: summarize(fixedCost), before, after: fixedCost,
  });
  res.json({ fixedCost });
};

export const remove: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  const before = await fixedCostsService.requireFixedCost(id);
  await fixedCostsService.remove(id);
  await auditService.record(currentUser(res), {
    action: "delete", entity: "fixed_cost", entityId: id, storeId: before.storeId,
    summary: summarize(before), before,
  });
  res.status(204).end();
};
