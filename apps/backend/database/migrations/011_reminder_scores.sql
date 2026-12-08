-- After the LINE "forgot to record" reminder, the first user to record the missing sales gets a
-- point, and LINE is told who did it.

-- Each store and day a reminder reached LINE for; resolved by the first sales entry after it.
CREATE TABLE recording_reminders (
  store_id    INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  date        DATE NOT NULL,
  reminded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ,
  resolved_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  PRIMARY KEY (store_id, date)
);

-- Points per user per month ("YYYY-MM" in Thailand, when earned): +1 per store and day caught up.
CREATE TABLE user_scores (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  month   CHAR(7) NOT NULL,
  points  INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, month)
);
