import type { RequestHandler } from "express";
import { auditLogQuery } from "../schemas/audit.schema";
import * as auditService from "../services/audit.service";

export const list: RequestHandler = async (req, res) => {
  res.json({ logs: await auditService.list(auditLogQuery.parse(req.query)) });
};
