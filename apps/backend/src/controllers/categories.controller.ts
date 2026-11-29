import type { RequestHandler } from "express";
import { idParam } from "../schemas/common.schema";
import {
  createCategoryBody,
  listCategoriesQuery,
  updateCategoryBody,
} from "../schemas/categories.schema";
import * as categoriesService from "../services/categories.service";

export const list: RequestHandler = async (req, res) => {
  const { includeInactive } = listCategoriesQuery.parse(req.query);
  res.json({ categories: await categoriesService.list(includeInactive) });
};

export const create: RequestHandler = async (req, res) => {
  const { name, kind } = createCategoryBody.parse(req.body);
  res.status(201).json({ category: await categoriesService.create(name, kind) });
};

export const update: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  const fields = updateCategoryBody.parse(req.body);
  res.json({ category: await categoriesService.update(id, fields) });
};
