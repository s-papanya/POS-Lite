-- Initial schema: users and sessions, stores, categories, transactions, fixed costs.

CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  username      TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name  TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Only a SHA-256 hash of the session token is stored; the raw token lives in an httpOnly cookie.
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_id_idx ON sessions(user_id);

CREATE TABLE stores (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  note       TEXT,
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE categories (
  id        SERIAL PRIMARY KEY,
  name      TEXT NOT NULL,
  kind      TEXT NOT NULL CHECK (kind IN ('income', 'expense')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (name, kind)
);

-- One row per manually recorded income or expense. Today an income row is usually the
-- day's sales total; per-product sales can later be added as separate tables that roll up here.
CREATE TABLE transactions (
  id          SERIAL PRIMARY KEY,
  store_id    INTEGER NOT NULL REFERENCES stores(id),
  date        DATE NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('income', 'expense')),
  category_id INTEGER NOT NULL REFERENCES categories(id),
  amount      NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  note        TEXT,
  created_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX transactions_store_date_idx ON transactions(store_id, date);
CREATE INDEX transactions_date_idx ON transactions(date);

-- Recurring costs (e.g. staff wages, rent) spread into every day between start_date and end_date.
CREATE TABLE fixed_costs (
  id          SERIAL PRIMARY KEY,
  store_id    INTEGER NOT NULL REFERENCES stores(id),
  category_id INTEGER NOT NULL REFERENCES categories(id),
  name        TEXT NOT NULL,
  amount      NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  period      TEXT NOT NULL CHECK (period IN ('daily', 'monthly')),
  start_date  DATE NOT NULL,
  end_date    DATE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_date IS NULL OR end_date >= start_date)
);
CREATE INDEX fixed_costs_store_idx ON fixed_costs(store_id);
