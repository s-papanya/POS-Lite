import type { RequestHandler } from "express";
import { idParam } from "../schemas/common.schema";
import { createUserBody, updateUserBody } from "../schemas/users.schema";
import * as usersService from "../services/users.service";
import * as auditService from "../services/audit.service";
import { currentUser } from "../middlewares/auth";

export const list: RequestHandler = async (_req, res) => {
  res.json({ users: await usersService.list() });
};

export const create: RequestHandler = async (req, res) => {
  const body = createUserBody.parse(req.body);
  const user = await usersService.create(body);
  await auditService.record(currentUser(res), {
    action: "create", entity: "user", entityId: user.id,
    summary: `บัญชี "${user.displayName}" (${user.username})`, after: user,
  });
  res.status(201).json({ user });
};

export const update: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  const fields = updateUserBody.parse(req.body);
  const before = await usersService.requireUser(id);
  const user = await usersService.update(currentUser(res).id, id, fields);
  // Passwords are never logged; only the fact that one was changed.
  await auditService.record(currentUser(res), {
    action: "update", entity: "user", entityId: id,
    summary: `บัญชี "${user.displayName}"${fields.password ? " · เปลี่ยนรหัสผ่าน" : ""}`,
    before, after: user,
  });
  res.json({ user });
};
