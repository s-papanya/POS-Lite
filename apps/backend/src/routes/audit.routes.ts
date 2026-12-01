import { Router } from "express";
import * as auditController from "../controllers/audit.controller";
import { requireAdmin } from "../middlewares/auth";

export const auditRoutes = Router();

auditRoutes.get("/", requireAdmin, auditController.list);
