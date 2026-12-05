import { pool } from "../configs/db";

export type SummaryDay = "today" | "yesterday";
export type RecipientType = "user" | "group" | "room";

export interface LineSettings {
  channelSecret: string | null;
  channelAccessToken: string | null;
  botName: string | null;
  botBasicId: string | null;
  appUrl: string | null;
  notifyPending: boolean;
  dailySummary: boolean;
  summaryHour: number;
  summaryDay: SummaryDay;
  summarySentOn: string | null;
  reminder: boolean;
  reminderHour: number;
  reminderSentOn: string | null;
  schedulerSeenAt: Date | null;
}

export interface LineRecipient {
  id: number;
  lineId: string;
  type: RecipientType;
  name: string | null;
  isEnabled: boolean;
  isConnected: boolean;
  lastSentAt: Date | null;
  lastError: string | null;
  createdAt: Date;
}

const DEFAULTS: LineSettings = {
  channelSecret: null,
  channelAccessToken: null,
  botName: null,
  botBasicId: null,
  appUrl: null,
  notifyPending: true,
  dailySummary: false,
  summaryHour: 21,
  summaryDay: "today",
  summarySentOn: null,
  reminder: false,
  reminderHour: 20,
  reminderSentOn: null,
  schedulerSeenAt: null,
};

const SETTINGS_COLUMNS = `
  channel_secret AS "channelSecret", channel_access_token AS "channelAccessToken",
  bot_name AS "botName", bot_basic_id AS "botBasicId", app_url AS "appUrl",
  notify_pending AS "notifyPending", daily_summary AS "dailySummary",
  summary_hour AS "summaryHour", summary_day AS "summaryDay", summary_sent_on AS "summarySentOn",
  reminder, reminder_hour AS "reminderHour", reminder_sent_on AS "reminderSentOn",
  scheduler_seen_at AS "schedulerSeenAt"`;

export async function getSettings(): Promise<LineSettings> {
  const { rows } = await pool.query<LineSettings>(`SELECT ${SETTINGS_COLUMNS} FROM line_settings`);
  return rows[0] ?? DEFAULTS;
}

const COLUMN_OF: Record<keyof LineSettings, string> = {
  channelSecret: "channel_secret",
  channelAccessToken: "channel_access_token",
  botName: "bot_name",
  botBasicId: "bot_basic_id",
  appUrl: "app_url",
  notifyPending: "notify_pending",
  dailySummary: "daily_summary",
  summaryHour: "summary_hour",
  summaryDay: "summary_day",
  summarySentOn: "summary_sent_on",
  reminder: "reminder",
  reminderHour: "reminder_hour",
  reminderSentOn: "reminder_sent_on",
  schedulerSeenAt: "scheduler_seen_at",
};

/** Saves the given fields, creating the settings row on first use. */
export async function saveSettings(patch: Partial<LineSettings>): Promise<LineSettings> {
  const entries = Object.entries(patch).filter(([, v]) => v !== undefined) as [keyof LineSettings, unknown][];
  const columns = entries.map(([k]) => COLUMN_OF[k]);
  const values = entries.map(([, v]) => v);
  const { rows } = await pool.query<LineSettings>(
    `INSERT INTO line_settings (id${columns.map((c) => `, ${c}`).join("")})
          VALUES (TRUE${values.map((_, i) => `, $${i + 1}`).join("")})
     ON CONFLICT (id) DO UPDATE
        SET updated_at = now()${columns.map((c) => `, ${c} = EXCLUDED.${c}`).join("")}
     RETURNING ${SETTINGS_COLUMNS}`,
    values,
  );
  return rows[0]!;
}

/**
 * Marks today's summary as sent, but only if it has not been sent yet today. Returns false when
 * another run already claimed it, so two timers firing together send one summary.
 */
export async function claimDailySummary(today: string): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE line_settings SET summary_sent_on = $1
      WHERE daily_summary AND (summary_sent_on IS NULL OR summary_sent_on < $1)`,
    [today],
  );
  return rowCount === 1;
}

/** Same as claimDailySummary, for the "forgot to record" reminder. */
export async function claimReminder(today: string): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE line_settings SET reminder_sent_on = $1
      WHERE reminder AND (reminder_sent_on IS NULL OR reminder_sent_on < $1)`,
    [today],
  );
  return rowCount === 1;
}

export async function markSchedulerSeen(): Promise<void> {
  await pool.query(
    `INSERT INTO line_settings (id, scheduler_seen_at) VALUES (TRUE, now())
     ON CONFLICT (id) DO UPDATE SET scheduler_seen_at = now()`,
  );
}

const RECIPIENT_COLUMNS = `
  id, line_id AS "lineId", type, name, is_enabled AS "isEnabled", is_connected AS "isConnected",
  last_sent_at AS "lastSentAt", last_error AS "lastError", created_at AS "createdAt"`;

export async function listRecipients(): Promise<LineRecipient[]> {
  const { rows } = await pool.query<LineRecipient>(
    `SELECT ${RECIPIENT_COLUMNS} FROM line_recipients ORDER BY is_connected DESC, is_enabled DESC, id`,
  );
  return rows;
}

export async function findRecipient(id: number): Promise<LineRecipient | null> {
  const { rows } = await pool.query<LineRecipient>(`SELECT ${RECIPIENT_COLUMNS} FROM line_recipients WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

/** Enabled chats that can still receive messages. */
export async function listActiveRecipients(): Promise<LineRecipient[]> {
  const { rows } = await pool.query<LineRecipient>(
    `SELECT ${RECIPIENT_COLUMNS} FROM line_recipients WHERE is_enabled AND is_connected ORDER BY id`,
  );
  return rows;
}

/**
 * Records a chat seen by the webhook (or added by hand). Returns the row and whether it is new.
 * A chat that comes back (re-added as a friend, re-invited) is connected again but stays off
 * until an admin turns it on, as it was before.
 */
export async function upsertRecipient(
  lineId: string,
  type: RecipientType,
  name: string | null,
): Promise<{ recipient: LineRecipient; isNew: boolean }> {
  const { rows } = await pool.query<LineRecipient & { isNew: boolean }>(
    `INSERT INTO line_recipients (line_id, type, name) VALUES ($1, $2, $3)
     ON CONFLICT (line_id) DO UPDATE
        SET is_connected = TRUE, seen_at = now(), name = COALESCE(EXCLUDED.name, line_recipients.name)
     RETURNING ${RECIPIENT_COLUMNS}, (xmax = 0) AS "isNew"`,
    [lineId, type, name],
  );
  const { isNew, ...recipient } = rows[0]!;
  return { recipient, isNew };
}

export async function recipientExists(lineId: string): Promise<boolean> {
  const { rowCount } = await pool.query(`SELECT 1 FROM line_recipients WHERE line_id = $1 AND is_connected`, [lineId]);
  return rowCount === 1;
}

export async function disconnectRecipient(lineId: string): Promise<void> {
  await pool.query(`UPDATE line_recipients SET is_connected = FALSE, seen_at = now() WHERE line_id = $1`, [lineId]);
}

export async function updateRecipient(id: number, patch: { isEnabled?: boolean; name?: string | null }): Promise<LineRecipient | null> {
  const { rows } = await pool.query<LineRecipient>(
    `UPDATE line_recipients
        SET is_enabled = COALESCE($2, is_enabled),
            name = CASE WHEN $3 THEN $4 ELSE name END
      WHERE id = $1
      RETURNING ${RECIPIENT_COLUMNS}`,
    [id, patch.isEnabled ?? null, patch.name !== undefined, patch.name ?? null],
  );
  return rows[0] ?? null;
}

export async function removeRecipient(id: number): Promise<boolean> {
  const { rowCount } = await pool.query(`DELETE FROM line_recipients WHERE id = $1`, [id]);
  return rowCount === 1;
}

export async function removeAllRecipients(): Promise<void> {
  await pool.query(`DELETE FROM line_recipients`);
}

export async function recordDelivery(id: number, error: string | null): Promise<void> {
  await pool.query(
    error === null
      ? `UPDATE line_recipients SET last_sent_at = now(), last_error = NULL WHERE id = $1`
      : `UPDATE line_recipients SET last_error = $2 WHERE id = $1`,
    error === null ? [id] : [id, error],
  );
}
