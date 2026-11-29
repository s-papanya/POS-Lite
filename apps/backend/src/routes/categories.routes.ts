import { Router } from "express";
import * as categoriesController from "../controllers/categories.controller";

export const categoriesRoutes = Router();

categoriesRoutes.get("/", categoriesController.list);
categoriesRoutes.post("/", categoriesController.create);
categoriesRoutes.patch("/:id", categoriesController.update);
