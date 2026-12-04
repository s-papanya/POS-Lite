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

/** `from`/`to` (and optional `storeId`) query fields; add the range checks with `checkDateRange`. */
export const dateRangeFields = {
  storeId: z.coerce.number().int().positive().optional(),
  from: isoDate,
  to: isoDate,
};

/** `from` must not be after `to`, and the range must be shorter than MAX_RANGE_DAYS. */
export const checkDateRange = <T extends z.ZodType<{ from: string; to: string }>>(schema: T) =>
  schema
    .refine((q) => q.from <= q.to, { message: "`from` must be on or before `to`" })
    .refine(
      (q) => (Date.parse(q.to) - Date.parse(q.from)) / 86_400_000 < MAX_RANGE_DAYS,
      { message: `Date range must be shorter than ${MAX_RANGE_DAYS} days` },
    );

export const dateRangeQuery = checkDateRange(z.object(dateRangeFields));
