import * as recipesRepository from "../repositories/recipes.repository";
import type { IngredientInput, RecipeInput } from "../repositories/recipes.repository";
import { HttpError, notFound } from "../helpers/httpError";

export const listIngredients = recipesRepository.listIngredients;
export const listRecipes = recipesRepository.listRecipes;

export async function requireIngredient(id: number) {
  const ingredient = await recipesRepository.findIngredient(id);
  if (!ingredient) throw notFound("Ingredient");
  return ingredient;
}

export async function requireRecipe(id: number) {
  const recipe = await recipesRepository.findRecipe(id);
  if (!recipe) throw notFound("Recipe");
  return recipe;
}

export async function createIngredient(input: IngredientInput) {
  return requireIngredient(await recipesRepository.createIngredient(input));
}

export async function updateIngredient(id: number, input: IngredientInput) {
  if (!(await recipesRepository.updateIngredient(id, input))) throw notFound("Ingredient");
  return requireIngredient(id);
}

export async function deleteIngredient(id: number) {
  const ingredient = await requireIngredient(id);
  if (ingredient.recipeCount > 0) throw new HttpError(409, "Ingredient is used in a recipe");
  await recipesRepository.deleteIngredient(id);
  return ingredient;
}

export async function createRecipe(input: RecipeInput) {
  return requireRecipe(await recipesRepository.createRecipe(input));
}

export async function updateRecipe(id: number, input: RecipeInput) {
  if (!(await recipesRepository.updateRecipe(id, input))) throw notFound("Recipe");
  return requireRecipe(id);
}

export async function deleteRecipe(id: number) {
  const recipe = await requireRecipe(id);
  await recipesRepository.deleteRecipe(id);
  return recipe;
}
