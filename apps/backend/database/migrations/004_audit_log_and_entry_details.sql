-- Activity log (who changed what, and when) plus more detailed fields on entries.

-- One row per create / update / delete. The actor's display name is copied in so the log still
-- reads correctly after an account is renamed. before/after hold JSON snapshots of the record.
CREATE TABLE audit_logs (
  id          BIGSERIAL PRIMARY KEY,
  user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  user_name   TEXT NOT NULL,
  action      TEXT NOT NULL CHECK (action IN ('create', 'update', 'delete')),
  entity      TEXT NOT NULL CHECK (entity IN ('transaction', 'fixed_cost', 'store', 'category', 'user')),
  entity_id   INTEGER NOT NULL,
  store_id    INTEGER REFERENCES stores(id) ON DELETE SET NULL,
  summary     TEXT NOT NULL,
  before      JSONB,
  after       JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_created_at_idx ON audit_logs(created_at DESC);
CREATE INDEX audit_logs_entity_idx ON audit_logs(entity, entity_id);

-- Last edit of an entry.
ALTER TABLE transactions ADD COLUMN updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE transactions ADD COLUMN updated_at TIMESTAMPTZ;

-- Optional details. Expenses: quantity × unit price, unit, supplier. Income: sales channel and
-- number of bills/customers (for average spend per bill). Both: payment method.
ALTER TABLE transactions ADD COLUMN quantity NUMERIC(12, 3) CHECK (quantity > 0);
ALTER TABLE transactions ADD COLUMN unit TEXT;
ALTER TABLE transactions ADD COLUMN unit_price NUMERIC(12, 2) CHECK (unit_price > 0);
ALTER TABLE transactions ADD COLUMN supplier TEXT;
ALTER TABLE transactions ADD COLUMN channel TEXT;
ALTER TABLE transactions ADD COLUMN customer_count INTEGER CHECK (customer_count >= 0);
ALTER TABLE transactions ADD COLUMN payment_method TEXT
  CHECK (payment_method IN ('cash', 'transfer', 'card', 'credit', 'other'));
