import { Router } from "express";
import * as breakEvenController from "../controllers/breakEven.controller";

export const breakEvenRoutes = Router();

// Same access as reports: any logged-in user.
breakEvenRoutes.get("/", breakEvenController.forStore);
