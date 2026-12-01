import { Router } from "express";
import * as quickEntriesController from "../controllers/quickEntries.controller";
import { requireAdmin } from "../middlewares/auth";

export const quickEntriesRoutes = Router();

// Anyone logged in can send a message; only admins approve what the app could not file.
quickEntriesRoutes.post("/preview", quickEntriesController.preview);
quickEntriesRoutes.post("/", quickEntriesController.create);
quickEntriesRoutes.get("/pending/count", quickEntriesController.countPending);
quickEntriesRoutes.get("/pending", requireAdmin, quickEntriesController.listPending);
quickEntriesRoutes.post("/items/:id/approve", requireAdmin, quickEntriesController.approve);
quickEntriesRoutes.post("/items/:id/dismiss", requireAdmin, quickEntriesController.dismiss);
quickEntriesRoutes.get("/keywords", requireAdmin, quickEntriesController.listKeywords);
quickEntriesRoutes.delete("/keywords/:id", requireAdmin, quickEntriesController.removeKeyword);
