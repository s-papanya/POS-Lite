import { z } from "zod";
import { isoDate, money } from "./common.schema";

const message = z.string().trim().min(1).max(2000);

export const previewBody = z.object({
  message,
  /** The device's today, so "เมื่อวาน" means the day before the user's today. */
  today: isoDate,
});

export const createBody = z.object({
  message,
  storeId: z.number().int().positive(),
  date: isoDate,
  /** Save even though an item looks like an entry already recorded (see transactions' duplicateFlag). */
  allowDuplicate: z.boolean().default(false),
});

const quantity = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => /^\d{1,9}(\.\d{1,3})?$/.test(v) && Number(v) > 0, { message: "Invalid quantity" });

export const approveBody = z.object({
  name: z.string().trim().max(100),
  categoryId: z.number().int().positive(),
  amount: money,
  quantity: quantity.nullish().transform((v) => v ?? null),
  unit: z.string().trim().max(20).nullish().transform((v) => v || null),
  /** Remember the name → category for later messages. */
  remember: z.boolean().default(true),
});

export type ApproveBody = z.infer<typeof approveBody>;
