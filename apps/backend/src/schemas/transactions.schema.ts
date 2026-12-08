import { z } from "zod";
import { checkDateRange, dateRangeFields, isoDate, money, optionalText } from "./common.schema";

const shortText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));

export const PAYMENT_METHODS = ["cash", "transfer", "card", "credit", "other"] as const;

/** Positive quantity with at most 3 decimals, as a string like "2.5". */
const quantity = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => /^\d{1,9}(\.\d{1,3})?$/.test(v) && Number(v) > 0, {
    message: "Quantity must be a positive number with at most 3 decimals",
  });

// The kind (income/expense) is taken from the category, so clients only send categoryId.
// Detail fields are optional; amount stays the source of truth (it may differ from
// quantity × unitPrice, e.g. after a discount).
export const transactionBody = z.object({
  storeId: z.number().int().positive(),
  date: isoDate,
  categoryId: z.number().int().positive(),
  amount: money,
  note: optionalText,
  quantity: quantity.nullish().transform((v) => v ?? null),
  unit: shortText(20),
  unitPrice: money.nullish().transform((v) => v ?? null),
  supplier: shortText(100),
  channel: shortText(50),
  customerCount: z.number().int().min(0).max(1_000_000).nullish().transform((v) => v ?? null),
  paymentMethod: z.enum(PAYMENT_METHODS).nullish().transform((v) => v ?? null),
});

export type TransactionBody = z.infer<typeof transactionBody>;

/**
 * Sent on create once the user has seen the "possible duplicate" warning and still wants to save.
 * Without it, an entry that matches a saved one is answered with 409 "Possible duplicate".
 */
export const duplicateFlag = z.object({ allowDuplicate: z.boolean().default(false) });

/** POST /transactions/batch: several entries for one store and date, saved together (all or none). */
export const transactionBatchBody = z.object({
  storeId: z.number().int().positive(),
  date: isoDate,
  items: z.array(transactionBody.omit({ storeId: true, date: true })).min(1).max(50),
});

export type TransactionBatchBody = z.infer<typeof transactionBatchBody>;

/**
 * GET /transactions: a date range plus optional search and filters.
 * `q` matches words in the note, category, supplier, channel, unit, store and who recorded it
 * (every word must match somewhere); a number in `q` also matches an exact amount.
 * `categoryId` of a main category includes its subcategories.
 */
export const transactionListQuery = checkDateRange(
  z.object({
    ...dateRangeFields,
    q: z
      .string()
      .trim()
      .max(100)
      .optional()
      .transform((v) => v || undefined),
    kind: z.enum(["income", "expense"]).optional(),
    categoryId: z.coerce.number().int().positive().optional(),
    paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  }),
);
