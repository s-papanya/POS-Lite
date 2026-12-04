-- LINE notifications through a LINE Official Account (Messaging API).
-- The channel secret and access token are entered by an admin in the app. They are never sent back
-- to the browser and never written to the activity log.

-- One row (id is always TRUE). Created on first save, so a missing row means "not set up".
CREATE TABLE line_settings (
  id                   BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
  channel_secret       TEXT,
  channel_access_token TEXT,
  -- From LINE's bot info when the token is saved, e.g. "ร้านเรา" and "@123abcde".
  bot_name             TEXT,
  bot_basic_id         TEXT,
  -- The app's address (taken from the admin's browser), used for links in messages.
  app_url              TEXT,
  notify_pending       BOOLEAN NOT NULL DEFAULT TRUE,
  daily_summary        BOOLEAN NOT NULL DEFAULT FALSE,
  -- Hour of the day in Thailand time when the summary goes out.
  summary_hour         SMALLINT NOT NULL DEFAULT 21 CHECK (summary_hour BETWEEN 0 AND 23),
  -- Which day the summary covers: the day it is sent, or the day before (for a morning summary).
  summary_day          TEXT NOT NULL DEFAULT 'today' CHECK (summary_day IN ('today', 'yesterday')),
  -- Thailand date the summary was last sent, so it goes out once a day however often the timer runs.
  summary_sent_on      DATE,
  -- Last time the timer ran, so the app can warn when nothing triggers the daily summary.
  scheduler_seen_at    TIMESTAMPTZ,
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Chats that can receive notifications: people who added the account as a friend, and groups it
-- was invited to. They register themselves through the webhook; an admin turns each one on.
CREATE TABLE line_recipients (
  id           SERIAL PRIMARY KEY,
  line_id      TEXT NOT NULL UNIQUE,
  type         TEXT NOT NULL CHECK (type IN ('user', 'group', 'room')),
  name         TEXT,
  is_enabled   BOOLEAN NOT NULL DEFAULT FALSE,
  -- False after the person blocks the account or the bot leaves the group.
  is_connected BOOLEAN NOT NULL DEFAULT TRUE,
  last_sent_at TIMESTAMPTZ,
  last_error   TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  seen_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE audit_logs DROP CONSTRAINT audit_logs_entity_check;
ALTER TABLE audit_logs ADD CONSTRAINT audit_logs_entity_check
  CHECK (entity IN ('transaction', 'fixed_cost', 'store', 'category', 'user', 'ingredient', 'recipe', 'line'));
