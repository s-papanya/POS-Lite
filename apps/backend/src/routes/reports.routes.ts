import { Router } from "express";
import * as reportsController from "../controllers/reports.controller";

export const reportsRoutes = Router();

reportsRoutes.get("/daily", reportsController.daily);
reportsRoutes.get("/by-category", reportsController.byCategory);
reportsRoutes.get("/monthly", reportsController.monthly);
reportsRoutes.get("/by-store", reportsController.byStore);
