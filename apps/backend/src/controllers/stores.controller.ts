import type { RequestHandler } from "express";
import { idParam } from "../schemas/common.schema";
import { createStoreBody, listStoresQuery, updateStoreBody } from "../schemas/stores.schema";
import * as storesService from "../services/stores.service";
import * as auditService from "../services/audit.service";
import { currentUser } from "../middlewares/auth";

export const list: RequestHandler = async (req, res) => {
  const { includeInactive } = listStoresQuery.parse(req.query);
  res.json({ stores: await storesService.list(includeInactive) });
};

export const create: RequestHandler = async (req, res) => {
  const { name, note } = createStoreBody.parse(req.body);
  const store = await storesService.create(name, note);
  await auditService.record(currentUser(res), {
    action: "create", entity: "store", entityId: store.id, storeId: store.id,
    summary: `ร้าน "${store.name}"`, after: store,
  });
  res.status(201).json({ store });
};

export const update: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  const fields = updateStoreBody.parse(req.body);
  const before = await storesService.requireExisting(id);
  const store = await storesService.update(id, fields);
  await auditService.record(currentUser(res), {
    action: "update", entity: "store", entityId: id, storeId: id,
    summary: `ร้าน "${store.name}"`, before, after: store,
  });
  res.json({ store });
};
