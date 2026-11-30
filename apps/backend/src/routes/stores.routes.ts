import { Router } from "express";
import * as storesController from "../controllers/stores.controller";
import { requireAdmin } from "../middlewares/auth";

export const storesRoutes = Router();

storesRoutes.get("/", storesController.list);
storesRoutes.post("/", requireAdmin, storesController.create);
storesRoutes.patch("/:id", requireAdmin, storesController.update);
