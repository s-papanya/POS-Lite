import type { RequestHandler } from "express";
import { currentUser } from "../middlewares/auth";
import { idParam } from "../schemas/common.schema";
import { ingredientBody, recipeBody } from "../schemas/recipes.schema";
import * as auditService from "../services/audit.service";
import * as recipesService from "../services/recipes.service";

export const listIngredients: RequestHandler = async (_req, res) => {
  res.json({ ingredients: await recipesService.listIngredients() });
};

export const createIngredient: RequestHandler = async (req, res) => {
  const ingredient = await recipesService.createIngredient(ingredientBody.parse(req.body));
  await auditService.record(currentUser(res), {
    action: "create", entity: "ingredient", entityId: ingredient.id,
    summary: `วัตถุดิบ "${ingredient.name}"`, after: ingredient,
  });
  res.status(201).json({ ingredient });
};

export const updateIngredient: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  const input = ingredientBody.parse(req.body);
  const before = await recipesService.requireIngredient(id);
  const ingredient = await recipesService.updateIngredient(id, input);
  await auditService.record(currentUser(res), {
    action: "update", entity: "ingredient", entityId: id,
    summary: `วัตถุดิบ "${ingredient.name}"`, before, after: ingredient,
  });
  res.json({ ingredient });
};

export const deleteIngredient: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  const before = await recipesService.deleteIngredient(id);
  await auditService.record(currentUser(res), {
    action: "delete", entity: "ingredient", entityId: id, summary: `วัตถุดิบ "${before.name}"`, before,
  });
  res.status(204).end();
};

export const listRecipes: RequestHandler = async (_req, res) => {
  res.json({ recipes: await recipesService.listRecipes() });
};

export const createRecipe: RequestHandler = async (req, res) => {
  const recipe = await recipesService.createRecipe(recipeBody.parse(req.body));
  await auditService.record(currentUser(res), {
    action: "create", entity: "recipe", entityId: recipe.id, summary: `สูตร "${recipe.name}"`, after: recipe,
  });
  res.status(201).json({ recipe });
};

export const updateRecipe: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  const input = recipeBody.parse(req.body);
  const before = await recipesService.requireRecipe(id);
  const recipe = await recipesService.updateRecipe(id, input);
  await auditService.record(currentUser(res), {
    action: "update", entity: "recipe", entityId: id, summary: `สูตร "${recipe.name}"`, before, after: recipe,
  });
  res.json({ recipe });
};

export const deleteRecipe: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  const before = await recipesService.deleteRecipe(id);
  await auditService.record(currentUser(res), {
    action: "delete", entity: "recipe", entityId: id, summary: `สูตร "${before.name}"`, before,
  });
  res.status(204).end();
};
