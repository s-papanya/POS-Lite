-- Days a store is closed outside its weekly schedule: "ปิดร้านวันนี้" ticked on the Today page (one
-- day), or a planned holiday such as Songkran (a range). Like open_weekdays, this only decides who
-- is reminded to record; entries can still be recorded on these days and profit rules ignore it.
CREATE TABLE store_closures (
  id         SERIAL PRIMARY KEY,
  store_id   INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  start_date DATE NOT NULL,
  end_date   DATE NOT NULL CHECK (end_date >= start_date),
  note       TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX store_closures_store_dates_idx ON store_closures(store_id, end_date);
