import { Router } from "express";
import * as recipesController from "../controllers/recipes.controller";
import { requireAdmin } from "../middlewares/auth";

// Everyone can see recipe costs; only admins change ingredients and recipes.
export const ingredientsRoutes = Router();
ingredientsRoutes.get("/", recipesController.listIngredients);
ingredientsRoutes.post("/", requireAdmin, recipesController.createIngredient);
ingredientsRoutes.put("/:id", requireAdmin, recipesController.updateIngredient);
ingredientsRoutes.delete("/:id", requireAdmin, recipesController.deleteIngredient);

export const recipesRoutes = Router();
recipesRoutes.get("/", recipesController.listRecipes);
recipesRoutes.post("/", requireAdmin, recipesController.createRecipe);
recipesRoutes.put("/:id", requireAdmin, recipesController.updateRecipe);
recipesRoutes.delete("/:id", requireAdmin, recipesController.deleteRecipe);
