import { Router } from "express";
import * as storesController from "../controllers/stores.controller";

export const storesRoutes = Router();

storesRoutes.get("/", storesController.list);
storesRoutes.post("/", storesController.create);
storesRoutes.patch("/:id", storesController.update);
