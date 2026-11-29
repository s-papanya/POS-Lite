import { Router } from "express";
import * as usersController from "../controllers/users.controller";
import { requireAdmin } from "../middlewares/auth";

export const usersRoutes = Router();

usersRoutes.use(requireAdmin);
usersRoutes.get("/", usersController.list);
usersRoutes.post("/", usersController.create);
usersRoutes.patch("/:id", usersController.update);
