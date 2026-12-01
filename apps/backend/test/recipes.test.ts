// Ingredients and recipes: CRUD, admin-only writes, and the ingredient-in-use guard.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "../src/configs/db";
import { createUser, resetDatabase, testPassword } from "./helpers";
import { startApi, type Api } from "./http";

const OWNER_PASSWORD = testPassword();
const MOM_PASSWORD = testPassword();

let api: Api;
let owner: string;
let mom: string;

beforeAll(async () => {
  api = await startApi();
});

afterAll(async () => {
  await api.close();
  await pool.end();
});

beforeEach(async () => {
  await resetDatabase();
  await createUser("owner", OWNER_PASSWORD, "admin");
  await createUser("mom", MOM_PASSWORD, "member");
  owner = await api.login("owner", OWNER_PASSWORD);
  mom = await api.login("mom", MOM_PASSWORD);
});

const flour = { name: "แป้งเค้ก", unit: "กรัม", packSize: "1000", packPrice: "45" };
const butter = { name: "เนยสด", unit: "กรัม", packSize: 227, packPrice: 95.5 };

describe("recipes", () => {
  it("saves ingredients and a recipe with its items in order", async () => {
    const f = await api.call("POST", "/ingredients", flour, owner);
    const b = await api.call("POST", "/ingredients", butter, owner);
    expect(f.status).toBe(201);
    expect(b.json.ingredient).toMatchObject({ packSize: "227.000", packPrice: "95.50", recipeCount: 0 });

    const r = await api.call("POST", "/recipes", {
      name: "บราวนี่",
      yieldQty: 12,
      sellingPrice: "35",
      items: [
        { ingredientId: b.json.ingredient.id, quantity: "113.5" },
        { ingredientId: f.json.ingredient.id, quantity: 150 },
      ],
    }, owner);
    expect(r.status).toBe(201);
    expect(r.json.recipe).toMatchObject({
      name: "บราวนี่",
      yieldQty: "12.000",
      yieldUnit: "ชิ้น",
      sellingPrice: "35.00",
      items: [
        { ingredientId: b.json.ingredient.id, quantity: "113.500" },
        { ingredientId: f.json.ingredient.id, quantity: "150.000" },
      ],
    });

    // Editing replaces the item list.
    const id = r.json.recipe.id;
    const edited = await api.call("PUT", `/recipes/${id}`, {
      name: "บราวนี่", yieldQty: 16, sellingPrice: null,
      items: [{ ingredientId: f.json.ingredient.id, quantity: 200 }],
    }, owner);
    expect(edited.json.recipe).toMatchObject({ yieldQty: "16.000", sellingPrice: null, items: [{ quantity: "200.000" }] });

    const list = await api.call("GET", "/recipes", undefined, mom);
    expect(list.json.recipes).toHaveLength(1);
  });

  it("will not delete an ingredient a recipe uses", async () => {
    const f = (await api.call("POST", "/ingredients", flour, owner)).json.ingredient;
    const r = (await api.call("POST", "/recipes", {
      name: "คุกกี้", yieldQty: 20, items: [{ ingredientId: f.id, quantity: 100 }],
    }, owner)).json.recipe;

    const blocked = await api.call("DELETE", `/ingredients/${f.id}`, undefined, owner);
    expect(blocked.status).toBe(409);
    expect(blocked.json.error).toBe("Ingredient is used in a recipe");

    expect((await api.call("DELETE", `/recipes/${r.id}`, undefined, owner)).status).toBe(204);
    expect((await api.call("DELETE", `/ingredients/${f.id}`, undefined, owner)).status).toBe(204);
  });

  it("rejects duplicates, bad values and the same ingredient twice", async () => {
    const f = (await api.call("POST", "/ingredients", flour, owner)).json.ingredient;
    expect((await api.call("POST", "/ingredients", { ...flour, name: "แป้งเค้ก " }, owner)).status).toBe(409);
    expect((await api.call("POST", "/ingredients", { ...flour, name: "x", packSize: 0 }, owner)).status).toBe(400);
    expect((await api.call("POST", "/recipes", {
      name: "x", yieldQty: 1, items: [{ ingredientId: f.id, quantity: 1 }, { ingredientId: f.id, quantity: 2 }],
    }, owner)).status).toBe(400);
    expect((await api.call("POST", "/recipes", {
      name: "x", yieldQty: 1, items: [{ ingredientId: 999, quantity: 1 }],
    }, owner)).status).toBe(400);
  });

  it("members can view but not change", async () => {
    expect((await api.call("GET", "/ingredients", undefined, mom)).status).toBe(200);
    expect((await api.call("POST", "/ingredients", flour, mom)).status).toBe(403);
    expect((await api.call("POST", "/recipes", { name: "x", yieldQty: 1, items: [] }, mom)).status).toBe(403);
  });

  it("logs changes in the activity log", async () => {
    await api.call("POST", "/ingredients", flour, owner);
    const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
    const logs = await api.call("GET", `/audit-logs?from=${day(-1)}&to=${day(1)}&entity=ingredient`, undefined, owner);
    expect(logs.status).toBe(200);
    expect(logs.json.logs[0]).toMatchObject({ action: "create", entity: "ingredient", summary: 'วัตถุดิบ "แป้งเค้ก"' });
  });
});
