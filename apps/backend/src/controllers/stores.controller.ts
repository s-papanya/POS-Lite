import type { RequestHandler } from "express";
import { idParam } from "../schemas/common.schema";
import { createStoreBody, listStoresQuery, updateStoreBody } from "../schemas/stores.schema";
import * as storesService from "../services/stores.service";

export const list: RequestHandler = async (req, res) => {
  const { includeInactive } = listStoresQuery.parse(req.query);
  res.json({ stores: await storesService.list(includeInactive) });
};

export const create: RequestHandler = async (req, res) => {
  const { name, note } = createStoreBody.parse(req.body);
  res.status(201).json({ store: await storesService.create(name, note) });
};

export const update: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  const fields = updateStoreBody.parse(req.body);
  res.json({ store: await storesService.update(id, fields) });
};
