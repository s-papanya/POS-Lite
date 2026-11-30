-- Subcategories: one level deep (e.g. วัตถุดิบ › หมู). A subcategory has the same kind as its parent;
-- the application enforces that the parent is a top-level category of the same kind.
-- Entries may use either a top-level category or one of its subcategories.

ALTER TABLE categories ADD COLUMN parent_id INTEGER REFERENCES categories(id);
CREATE INDEX categories_parent_id_idx ON categories(parent_id);

-- Names only need to be unique among siblings.
ALTER TABLE categories DROP CONSTRAINT categories_name_kind_key;
CREATE UNIQUE INDEX categories_sibling_name_idx ON categories (COALESCE(parent_id, 0), kind, name);
