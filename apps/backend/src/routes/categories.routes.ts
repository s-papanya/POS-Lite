import { Router } from "express";
import * as categoriesController from "../controllers/categories.controller";
import { requireAdmin } from "../middlewares/auth";

export const categoriesRoutes = Router();

categoriesRoutes.get("/", categoriesController.list);
categoriesRoutes.post("/", requireAdmin, categoriesController.create);
categoriesRoutes.patch("/:id", requireAdmin, categoriesController.update);
