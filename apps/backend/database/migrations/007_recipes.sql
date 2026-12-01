-- Recipe costing: ingredient prices and fixed recipes give a planned cost per piece.

-- What an ingredient costs: a pack of `pack_size` `unit` (e.g. 1000 กรัม) for `pack_price` baht.
-- Recipes use the same unit, so cost = quantity × pack_price / pack_size.
CREATE TABLE ingredients (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  unit        TEXT NOT NULL,
  pack_size   NUMERIC(12, 3) NOT NULL CHECK (pack_size > 0),
  pack_price  NUMERIC(12, 2) NOT NULL CHECK (pack_price >= 0),
  note        TEXT,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ingredients_name_idx ON ingredients (lower(name));

-- One batch of a recipe makes `yield_qty` `yield_unit` (e.g. 12 ชิ้น).
CREATE TABLE recipes (
  id             SERIAL PRIMARY KEY,
  name           TEXT NOT NULL,
  yield_qty      NUMERIC(12, 3) NOT NULL CHECK (yield_qty > 0),
  yield_unit     TEXT NOT NULL DEFAULT 'ชิ้น',
  selling_price  NUMERIC(12, 2) CHECK (selling_price > 0),
  note           TEXT,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX recipes_name_idx ON recipes (lower(name));

CREATE TABLE recipe_items (
  id             SERIAL PRIMARY KEY,
  recipe_id      INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  ingredient_id  INTEGER NOT NULL REFERENCES ingredients(id) ON DELETE RESTRICT,
  quantity       NUMERIC(12, 3) NOT NULL CHECK (quantity > 0),
  position       INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX recipe_items_recipe_idx ON recipe_items (recipe_id);
CREATE INDEX recipe_items_ingredient_idx ON recipe_items (ingredient_id);

ALTER TABLE audit_logs DROP CONSTRAINT audit_logs_entity_check;
ALTER TABLE audit_logs ADD CONSTRAINT audit_logs_entity_check
  CHECK (entity IN ('transaction', 'fixed_cost', 'store', 'category', 'user', 'ingredient', 'recipe'));
