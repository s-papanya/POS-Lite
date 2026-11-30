import { z } from "zod";

export const idParam = z.object({ id: z.coerce.number().int().positive() });

export const isoDate = z.iso.date();

/** Positive money amount with at most 2 decimals, normalised to a string like "1234.50". */
export const money = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => /^\d{1,10}(\.\d{1,2})?$/.test(v) && Number(v) > 0, {
    message: "Amount must be a positive number with at most 2 decimals",
  });

export const optionalText = z
  .string()
  .trim()
  .max(500)
  .nullish()
  .transform((v) => (v ? v : null));

export const MAX_RANGE_DAYS = 400;

export const dateRangeQuery = z
  .object({
    storeId: z.coerce.number().int().positive().optional(),
    from: isoDate,
    to: isoDate,
  })
  .refine((q) => q.from <= q.to, { message: "`from` must be on or before `to`" })
  .refine(
    (q) => (Date.parse(q.to) - Date.parse(q.from)) / 86_400_000 < MAX_RANGE_DAYS,
    { message: `Date range must be shorter than ${MAX_RANGE_DAYS} days` },
  );
