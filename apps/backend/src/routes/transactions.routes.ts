import { Router } from "express";
import * as transactionsController from "../controllers/transactions.controller";

export const transactionsRoutes = Router();

transactionsRoutes.get("/", transactionsController.list);
transactionsRoutes.get("/suggestions", transactionsController.suggestions);
transactionsRoutes.get("/:id", transactionsController.get);
transactionsRoutes.post("/", transactionsController.create);
transactionsRoutes.post("/batch", transactionsController.createMany);
transactionsRoutes.put("/:id", transactionsController.update);
transactionsRoutes.delete("/:id", transactionsController.remove);
