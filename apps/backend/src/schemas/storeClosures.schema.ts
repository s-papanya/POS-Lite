import { z } from "zod";
import { isoDate, MAX_RANGE_DAYS, optionalText } from "./common.schema";

export const storeClosureQuery = z
  .object({
    from: isoDate,
    to: isoDate,
    storeId: z.coerce.number().int().positive().optional(),
  })
  .refine((q) => q.from <= q.to, { message: "`from` must be on or before `to`" });

/** `storeIds` lets one request close several stores (e.g. all stores for Songkran). */
export const storeClosureBody = z
  .object({
    storeIds: z.array(z.number().int().positive()).min(1).max(50),
    startDate: isoDate,
    endDate: isoDate,
    note: optionalText,
  })
  .refine((b) => b.startDate <= b.endDate, { message: "`startDate` must be on or before `endDate`" })
  .refine((b) => (Date.parse(b.endDate) - Date.parse(b.startDate)) / 86_400_000 < MAX_RANGE_DAYS, {
    message: `A closure must be shorter than ${MAX_RANGE_DAYS} days`,
  });

export type StoreClosureBody = z.infer<typeof storeClosureBody>;
