import type { PoolClient } from "pg";
import { pool } from "../configs/db";

export interface Ingredient {
  id: number;
  name: string;
  unit: string;
  packSize: string;
  packPrice: string;
  note: string | null;
  brand: string | null;
  /** Where it is bought. */
  shop: string | null;
  /** Stored photo of the product, or null. */
  photo: { id: string; key: string } | null;
  updatedAt: string;
  /** How many recipes use it (an ingredient in use cannot be deleted). */
  recipeCount: number;
}

export interface IngredientInput {
  name: string;
  unit: string;
  packSize: string;
  packPrice: string;
  note: string | null;
  brand: string | null;
  shop: string | null;
  photoId: string | null;
}

export interface RecipeItem {
  ingredientId: number;
  quantity: string;
}

export interface Recipe {
  id: number;
  name: string;
  yieldQty: string;
  yieldUnit: string;
  sellingPrice: string | null;
  note: string | null;
  updatedAt: string;
  items: RecipeItem[];
}

export type RecipeInput = Omit<Recipe, "id" | "updatedAt">;

const INGREDIENT_COLUMNS = `i.id, i.name, i.unit, i.pack_size::text AS "packSize", i.pack_price::text AS "packPrice",
  i.note, i.brand, i.shop, i.updated_at AS "updatedAt",
  (SELECT json_build_object('id', m.id, 'key', m.storage_key) FROM media m WHERE m.id = i.photo_id) AS photo,
  (SELECT count(DISTINCT ri.recipe_id)::int FROM recipe_items ri WHERE ri.ingredient_id = i.id) AS "recipeCount"`;

export async function listIngredients(): Promise<Ingredient[]> {
  const { rows } = await pool.query<Ingredient>(`SELECT ${INGREDIENT_COLUMNS} FROM ingredients i ORDER BY i.name`);
  return rows;
}

export async function findIngredient(id: number): Promise<Ingredient | null> {
  const { rows } = await pool.query<Ingredient>(`SELECT ${INGREDIENT_COLUMNS} FROM ingredients i WHERE i.id = $1`, [id]);
  return rows[0] ?? null;
}

export async function createIngredient(input: IngredientInput): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO ingredients (name, unit, pack_size, pack_price, note, brand, shop, photo_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [input.name, input.unit, input.packSize, input.packPrice, input.note, input.brand, input.shop, input.photoId],
  );
  return rows[0]!.id;
}

export async function updateIngredient(id: number, input: IngredientInput): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE ingredients SET name = $2, unit = $3, pack_size = $4, pack_price = $5, note = $6, brand = $7, shop = $8,
            photo_id = $9, updated_at = now()
      WHERE id = $1`,
    [id, input.name, input.unit, input.packSize, input.packPrice, input.note, input.brand, input.shop, input.photoId],
  );
  return rowCount === 1;
}

export async function deleteIngredient(id: number): Promise<boolean> {
  const { rowCount } = await pool.query(`DELETE FROM ingredients WHERE id = $1`, [id]);
  return rowCount === 1;
}

const RECIPE_COLUMNS = `r.id, r.name, r.yield_qty::text AS "yieldQty", r.yield_unit AS "yieldUnit",
  r.selling_price::text AS "sellingPrice", r.note, r.updated_at AS "updatedAt",
  COALESCE((SELECT json_agg(json_build_object('ingredientId', ri.ingredient_id, 'quantity', ri.quantity::text)
                            ORDER BY ri.position, ri.id)
              FROM recipe_items ri WHERE ri.recipe_id = r.id), '[]'::json) AS items`;

export async function listRecipes(): Promise<Recipe[]> {
  const { rows } = await pool.query<Recipe>(`SELECT ${RECIPE_COLUMNS} FROM recipes r ORDER BY r.name`);
  return rows;
}

export async function findRecipe(id: number): Promise<Recipe | null> {
  const { rows } = await pool.query<Recipe>(`SELECT ${RECIPE_COLUMNS} FROM recipes r WHERE r.id = $1`, [id]);
  return rows[0] ?? null;
}

async function inTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function replaceItems(client: PoolClient, recipeId: number, items: RecipeItem[]) {
  await client.query(`DELETE FROM recipe_items WHERE recipe_id = $1`, [recipeId]);
  if (items.length === 0) return;
  await client.query(
    `INSERT INTO recipe_items (recipe_id, ingredient_id, quantity, position)
     SELECT $1, t.ingredient_id, t.quantity, t.position - 1
       FROM unnest($2::int[], $3::numeric[]) WITH ORDINALITY AS t(ingredient_id, quantity, position)`,
    [recipeId, items.map((i) => i.ingredientId), items.map((i) => i.quantity)],
  );
}

export function createRecipe(input: RecipeInput): Promise<number> {
  return inTransaction(async (client) => {
    const { rows } = await client.query<{ id: number }>(
      `INSERT INTO recipes (name, yield_qty, yield_unit, selling_price, note) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [input.name, input.yieldQty, input.yieldUnit, input.sellingPrice, input.note],
    );
    const id = rows[0]!.id;
    await replaceItems(client, id, input.items);
    return id;
  });
}

export function updateRecipe(id: number, input: RecipeInput): Promise<boolean> {
  return inTransaction(async (client) => {
    const { rowCount } = await client.query(
      `UPDATE recipes SET name = $2, yield_qty = $3, yield_unit = $4, selling_price = $5, note = $6, updated_at = now()
        WHERE id = $1`,
      [id, input.name, input.yieldQty, input.yieldUnit, input.sellingPrice, input.note],
    );
    if (rowCount !== 1) return false;
    await replaceItems(client, id, input.items);
    return true;
  });
}

export async function deleteRecipe(id: number): Promise<boolean> {
  const { rowCount } = await pool.query(`DELETE FROM recipes WHERE id = $1`, [id]);
  return rowCount === 1;
}
