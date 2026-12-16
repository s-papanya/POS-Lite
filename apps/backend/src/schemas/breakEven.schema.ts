import { z } from "zod";

export const LOOKBACK_DAYS = [30, 90, 180] as const;

/** One store, and how many days back (ending yesterday) to average sales and costs over. */
export const breakEvenQuery = z.object({
  storeId: z.coerce.number().int().positive(),
  days: z.coerce
    .number()
    .int()
    .refine((d) => (LOOKBACK_DAYS as readonly number[]).includes(d), {
      message: `days must be one of ${LOOKBACK_DAYS.join(", ")}`,
    })
    .default(90),
});
