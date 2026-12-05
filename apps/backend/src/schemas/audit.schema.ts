import { z } from "zod";
import { isoDate, MAX_RANGE_DAYS } from "./common.schema";

export const auditLogQuery = z
  .object({
    from: isoDate,
    to: isoDate,
    userId: z.coerce.number().int().positive().optional(),
    storeId: z.coerce.number().int().positive().optional(),
    entityId: z.coerce.number().int().positive().optional(),
    entity: z.enum(["transaction", "fixed_cost", "store", "category", "user", "ingredient", "recipe", "line"]).optional(),
    limit: z.coerce.number().int().min(1).max(1000).default(500),
  })
  .refine((q) => q.from <= q.to, { message: "`from` must be on or before `to`" })
  .refine((q) => (Date.parse(q.to) - Date.parse(q.from)) / 86_400_000 < MAX_RANGE_DAYS, {
    message: `Date range must be shorter than ${MAX_RANGE_DAYS} days`,
  });
