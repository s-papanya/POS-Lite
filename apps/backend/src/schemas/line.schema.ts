import { z } from "zod";

/** The app's own address (scheme and host only), sent by the admin's browser for links in messages. */
const appUrl = z
  .string()
  .trim()
  .max(200)
  .regex(/^https?:\/\/[^\s/?#]+$/)
  .optional();

export const connectBody = z.object({
  // From the LINE Developers console, Messaging API channel → Basic settings / Messaging API.
  channelSecret: z.string().trim().regex(/^[0-9a-f]{32}$/i),
  channelAccessToken: z.string().trim().min(20).max(1000).regex(/^[A-Za-z0-9+/=._-]+$/),
  appUrl,
});

export type ConnectBody = z.infer<typeof connectBody>;

export const settingsBody = z.object({
  notifyPending: z.boolean(),
  dailySummary: z.boolean(),
  summaryHour: z.number().int().min(0).max(23),
  summaryDay: z.enum(["today", "yesterday"]),
  // Optional so older clients that do not know the reminder keep working.
  reminder: z.boolean().optional(),
  reminderHour: z.number().int().min(0).max(23).optional(),
  appUrl,
});

export type SettingsBody = z.infer<typeof settingsBody>;

/** User (U…), group (C…) or room (R…) id. */
export const recipientCreateBody = z.object({
  lineId: z.string().trim().regex(/^[UCR][0-9a-f]{32}$/),
});

export const recipientUpdateBody = z.object({ isEnabled: z.boolean() });
