import { Router } from "express";
import * as authController from "../controllers/auth.controller";
import { requireAuth } from "../middlewares/auth";
import { loginRateLimit } from "../middlewares/rateLimit";

export const authRoutes = Router();

authRoutes.post("/login", loginRateLimit, authController.login);
authRoutes.post("/logout", authController.logout);
authRoutes.get("/me", requireAuth, authController.me);
authRoutes.post("/password", requireAuth, loginRateLimit, authController.changePassword);
