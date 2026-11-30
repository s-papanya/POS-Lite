import type { RequestHandler } from "express";
import { idParam } from "../schemas/common.schema";
import { createUserBody, updateUserBody } from "../schemas/users.schema";
import * as usersService from "../services/users.service";
import { currentUser } from "../middlewares/auth";

export const list: RequestHandler = async (_req, res) => {
  res.json({ users: await usersService.list() });
};

export const create: RequestHandler = async (req, res) => {
  const body = createUserBody.parse(req.body);
  res.status(201).json({ user: await usersService.create(body) });
};

export const update: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  const fields = updateUserBody.parse(req.body);
  res.json({ user: await usersService.update(currentUser(res).id, id, fields) });
};
