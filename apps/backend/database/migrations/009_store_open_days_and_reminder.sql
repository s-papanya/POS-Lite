-- Which weekdays each store normally opens (0 = Sunday … 6 = Saturday, as in JavaScript), so the
-- "forgot to record" reminder stays quiet on days off. Every day by default.
-- Profit rules do not use this: a day still counts as "open" for fixed costs when it has income,
-- so an expense recorded on a day off (e.g. buying stock on Sunday) never charges a day's wages.
ALTER TABLE stores ADD COLUMN open_weekdays SMALLINT[] NOT NULL DEFAULT '{0,1,2,3,4,5,6}'
  CHECK (open_weekdays <@ '{0,1,2,3,4,5,6}'::SMALLINT[]);

-- LINE reminder: on a store's opening day, if no sales were recorded by this hour, say so.
ALTER TABLE line_settings ADD COLUMN reminder BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE line_settings ADD COLUMN reminder_hour SMALLINT NOT NULL DEFAULT 20
  CHECK (reminder_hour BETWEEN 0 AND 23);
-- Thailand date the reminder was last checked, so it is checked once a day.
ALTER TABLE line_settings ADD COLUMN reminder_sent_on DATE;
