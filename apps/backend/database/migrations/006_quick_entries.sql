-- Quick entries: a free-text message such as "ซื้อหมู 2 กิโล 500 บาท ไก่ 2 กิโล 500 บาท" is split
-- into items. Items whose category is recognised are recorded as transactions straight away; the
-- rest wait as "pending" until an admin picks a category (or dismisses them).
-- Numbered 006 so it does not clash with 005 on the recipe-costing branch.

CREATE TABLE quick_entries (
  id         SERIAL PRIMARY KEY,
  store_id   INTEGER NOT NULL REFERENCES stores(id),
  date       DATE NOT NULL,
  message    TEXT NOT NULL,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE quick_entry_items (
  id             SERIAL PRIMARY KEY,
  quick_entry_id INTEGER NOT NULL REFERENCES quick_entries(id) ON DELETE CASCADE,
  position       INTEGER NOT NULL,
  -- The part of the message this item came from, and the item name taken from it ("หมู").
  source_text    TEXT NOT NULL,
  name           TEXT NOT NULL,
  kind           TEXT NOT NULL CHECK (kind IN ('income', 'expense')),
  amount         NUMERIC(12, 2) CHECK (amount > 0),
  quantity       NUMERIC(12, 3) CHECK (quantity > 0),
  unit           TEXT,
  -- Recognised (or, once approved, chosen) category.
  category_id    INTEGER REFERENCES categories(id),
  status         TEXT NOT NULL CHECK (status IN ('pending', 'recorded', 'dismissed')),
  transaction_id INTEGER REFERENCES transactions(id) ON DELETE SET NULL,
  resolved_by    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  resolved_at    TIMESTAMPTZ
);
CREATE INDEX quick_entry_items_entry_idx ON quick_entry_items(quick_entry_id);
CREATE INDEX quick_entry_items_pending_idx ON quick_entry_items(id) WHERE status = 'pending';

-- Words learned when an admin approves an item ("หมู" → วัตถุดิบ › หมู), used for later messages.
CREATE TABLE category_keywords (
  id          SERIAL PRIMARY KEY,
  keyword     TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('income', 'expense')),
  category_id INTEGER NOT NULL REFERENCES categories(id),
  created_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (keyword, kind)
);
