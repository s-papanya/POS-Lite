import { z } from "zod";
import { isoDate, money } from "./common.schema";

export const listFixedCostsQuery = z.object({
  storeId: z.coerce.number().int().positive().optional(),
});

export const fixedCostBody = z
  .object({
    storeId: z.number().int().positive(),
    categoryId: z.number().int().positive(),
    name: z.string().trim().min(1).max(100),
    amount: money,
    period: z.enum(["daily", "monthly"]),
    startDate: isoDate,
    endDate: isoDate.nullish().transform((v) => v ?? null),
  })
  .refine((b) => b.endDate === null || b.endDate >= b.startDate, {
    message: "endDate must be on or after startDate",
    path: ["endDate"],
  });

export type FixedCostBody = z.infer<typeof fixedCostBody>;
