import { Router } from "express";
import * as fixedCostsController from "../controllers/fixedCosts.controller";
import { requireAdmin } from "../middlewares/auth";

export const fixedCostsRoutes = Router();

fixedCostsRoutes.get("/", fixedCostsController.list);
fixedCostsRoutes.post("/", requireAdmin, fixedCostsController.create);
fixedCostsRoutes.put("/:id", requireAdmin, fixedCostsController.update);
fixedCostsRoutes.delete("/:id", requireAdmin, fixedCostsController.remove);
