import type { RequestHandler } from "express";
import { idParam } from "../schemas/common.schema";
import { storeClosureBody, storeClosureQuery } from "../schemas/storeClosures.schema";
import * as storeClosuresService from "../services/storeClosures.service";
import { currentUser } from "../middlewares/auth";

export const list: RequestHandler = async (req, res) => {
  res.json({ closures: await storeClosuresService.list(storeClosureQuery.parse(req.query)) });
};

export const create: RequestHandler = async (req, res) => {
  const closures = await storeClosuresService.create(storeClosureBody.parse(req.body), currentUser(res));
  res.status(201).json({ closures });
};

export const remove: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  await storeClosuresService.remove(id, currentUser(res));
  res.status(204).end();
};
