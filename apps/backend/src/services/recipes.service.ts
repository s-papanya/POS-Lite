import * as recipesRepository from "../repositories/recipes.repository";
import type {
  Ingredient as IngredientRow,
  IngredientInput,
  Recipe as RecipeRow,
  RecipeInput,
} from "../repositories/recipes.repository";
import { HttpError, notFound } from "../helpers/httpError";
import * as mediaService from "./media.service";

/** An ingredient with its photo's address instead of the storage key. */
export type Ingredient = Omit<IngredientRow, "photo"> & { photo: mediaService.Media | null };

const withPhotoUrl = (i: IngredientRow): Ingredient => ({ ...i, photo: i.photo && mediaService.toMedia(i.photo) });

export async function listIngredients() {
  return (await recipesRepository.listIngredients()).map(withPhotoUrl);
}

/** A recipe with file URLs; `video` is a YouTube id or an uploaded clip. */
export type Recipe = Omit<RecipeRow, "photo" | "video" | "videoYoutubeId" | "steps"> & {
  photo: mediaService.Media | null;
  video: { type: "youtube"; youtubeId: string } | ({ type: "file" } & mediaService.Media) | null;
  steps: { instruction: string; media: (mediaService.Media & { kind: "image" | "video" }) | null; ingredientIds: number[] }[];
};

function withMediaUrls({ photo, video, videoYoutubeId, steps, ...r }: RecipeRow): Recipe {
  return {
    ...r,
    photo: photo && mediaService.toMedia(photo),
    video: videoYoutubeId
      ? { type: "youtube", youtubeId: videoYoutubeId }
      : video && { type: "file", ...mediaService.toMedia(video) },
    steps: steps.map((s) => ({ ...s, media: s.media && { kind: s.media.kind, ...mediaService.toMedia(s.media) } })),
  };
}

export async function listRecipes() {
  return (await recipesRepository.listRecipes()).map(withMediaUrls);
}

/** Photos must be uploaded images, step media a photo or short clip, the video an uploaded video. */
async function checkRecipeMedia(input: RecipeInput) {
  await mediaService.requireImage(input.photoId);
  for (const step of input.steps) await mediaService.requireStepMedia(step.mediaId);
  await mediaService.requireVideo(input.videoId);
}

export async function requireIngredient(id: number) {
  const ingredient = await recipesRepository.findIngredient(id);
  if (!ingredient) throw notFound("Ingredient");
  return withPhotoUrl(ingredient);
}

export async function requireRecipe(id: number) {
  const recipe = await recipesRepository.findRecipe(id);
  if (!recipe) throw notFound("Recipe");
  return withMediaUrls(recipe);
}

export async function createIngredient(input: IngredientInput) {
  await mediaService.requireImage(input.photoId);
  return requireIngredient(await recipesRepository.createIngredient(input));
}

export async function updateIngredient(id: number, input: IngredientInput) {
  await mediaService.requireImage(input.photoId);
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
  await checkRecipeMedia(input);
  return requireRecipe(await recipesRepository.createRecipe(input));
}

export async function updateRecipe(id: number, input: RecipeInput) {
  await checkRecipeMedia(input);
  if (!(await recipesRepository.updateRecipe(id, input))) throw notFound("Recipe");
  return requireRecipe(id);
}

export async function deleteRecipe(id: number) {
  const recipe = await requireRecipe(id);
  await recipesRepository.deleteRecipe(id);
  return recipe;
}
