import { Router } from "express";
import * as lineController from "../controllers/line.controller";
import { requireAdmin } from "../middlewares/auth";

/** Public: LINE posts events here; requests are checked by their X-Line-Signature. */
export const lineWebhookRoutes = Router();
lineWebhookRoutes.post("/", lineController.webhook);

/** Admin only: connecting the LINE account and choosing what is sent to whom. */
export const lineRoutes = Router();
lineRoutes.use(requireAdmin);
lineRoutes.get("/", lineController.status);
lineRoutes.put("/settings", lineController.updateSettings);
lineRoutes.put("/connection", lineController.connect);
lineRoutes.delete("/connection", lineController.disconnect);
lineRoutes.get("/quota", lineController.quota);
lineRoutes.post("/recipients", lineController.addRecipient);
lineRoutes.patch("/recipients/:id", lineController.updateRecipient);
lineRoutes.delete("/recipients/:id", lineController.removeRecipient);
lineRoutes.post("/test", lineController.sendTest);
lineRoutes.post("/daily-summary", lineController.sendDailySummary);
