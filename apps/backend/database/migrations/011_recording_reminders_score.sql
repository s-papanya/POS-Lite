-- Confirms, by LINE, when a store finally records its sales after the "forgot to record"
-- reminder went out, and counts how many times each user caught it up on time this month.

-- One row per store+date the reminder covered; resolved once sales are recorded for that
-- store and date (whichever user does it first).
CREATE TABLE recording_reminders (
  store_id INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  reminded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ,
  PRIMARY KEY (store_id, date)
);

-- How many times each user recorded sales after being reminded, per month ("YYYY-MM"). Starts
-- over each month; nothing here if a user has never caught one up.
CREATE TABLE on_time_scores (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  month CHAR(7) NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, month)
);
