import { Router } from "express";
import * as fixedCostsController from "../controllers/fixedCosts.controller";

export const fixedCostsRoutes = Router();

fixedCostsRoutes.get("/", fixedCostsController.list);
fixedCostsRoutes.post("/", fixedCostsController.create);
fixedCostsRoutes.put("/:id", fixedCostsController.update);
fixedCostsRoutes.delete("/:id", fixedCostsController.remove);
