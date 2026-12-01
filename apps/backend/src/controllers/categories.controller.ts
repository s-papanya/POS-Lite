import type { RequestHandler } from "express";
import { idParam } from "../schemas/common.schema";
import {
  createCategoryBody,
  listCategoriesQuery,
  updateCategoryBody,
} from "../schemas/categories.schema";
import * as categoriesService from "../services/categories.service";
import * as auditService from "../services/audit.service";
import { currentUser } from "../middlewares/auth";

export const list: RequestHandler = async (req, res) => {
  const { includeInactive } = listCategoriesQuery.parse(req.query);
  res.json({ categories: await categoriesService.list(includeInactive) });
};

export const create: RequestHandler = async (req, res) => {
  const body = createCategoryBody.parse(req.body);
  const category = await categoriesService.create(body);
  await auditService.record(currentUser(res), {
    action: "create", entity: "category", entityId: category.id,
    summary: `หมวด "${category.name}"`, after: category,
  });
  res.status(201).json({ category });
};

export const update: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  const fields = updateCategoryBody.parse(req.body);
  const before = await categoriesService.requireExisting(id);
  const category = await categoriesService.update(id, fields);
  await auditService.record(currentUser(res), {
    action: "update", entity: "category", entityId: id,
    summary: `หมวด "${category.name}"`, before, after: category,
  });
  res.json({ category });
};
