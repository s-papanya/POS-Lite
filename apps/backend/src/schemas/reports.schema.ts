import { z } from "zod";

export const MAX_MONTHS = 13;

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Expected YYYY-MM");

const monthIndex = (m: string) => {
  const [y, mo] = m.split("-").map(Number);
  return y! * 12 + mo! - 1;
};

/** Inclusive month range, e.g. from=2026-01&to=2026-12. */
export const monthRangeQuery = z
  .object({
    storeId: z.coerce.number().int().positive().optional(),
    from: month,
    to: month,
  })
  .refine((q) => q.from <= q.to, { message: "`from` must be on or before `to`" })
  .refine((q) => monthIndex(q.to) - monthIndex(q.from) < MAX_MONTHS, {
    message: `At most ${MAX_MONTHS} months`,
  });
