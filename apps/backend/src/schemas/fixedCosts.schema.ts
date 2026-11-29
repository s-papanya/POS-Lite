import { z } from "zod";
import { isoDate, money } from "./common.schema";
import type { FixedCostInput } from "../repositories/fixedCosts.repository";

export const listFixedCostsQuery = z.object({
  storeId: z.coerce.number().int().positive().optional(),
});

/** Percentage between 0 (exclusive) and 100 with at most 2 decimals, as a string like "10". */
const percent = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => /^\d{1,3}(\.\d{1,2})?$/.test(v) && Number(v) > 0 && Number(v) <= 100, {
    message: "Rate must be a percentage between 0 and 100",
  });

const common = {
  storeId: z.number().int().positive(),
  categoryId: z.number().int().positive(),
  name: z.string().trim().min(1).max(100),
  startDate: isoDate,
  endDate: isoDate.nullish().transform((v) => v ?? null),
};

export const fixedCostBody = z
  .discriminatedUnion("period", [
    z.object({ ...common, period: z.literal("daily"), amount: money, openDaysOnly: z.boolean().default(true) }),
    z.object({ ...common, period: z.literal("monthly"), amount: money }),
    z.object({ ...common, period: z.literal("percent_of_sales"), rate: percent }),
  ])
  .refine((b) => b.endDate === null || b.endDate >= b.startDate, {
    message: "endDate must be on or after startDate",
    path: ["endDate"],
  })
  .transform(
    (b): FixedCostInput => ({
      storeId: b.storeId,
      categoryId: b.categoryId,
      name: b.name,
      period: b.period,
      amount: "amount" in b ? b.amount : null,
      rate: "rate" in b ? b.rate : null,
      openDaysOnly: "openDaysOnly" in b ? b.openDaysOnly : false,
      startDate: b.startDate,
      endDate: b.endDate,
    }),
  );

export type FixedCostBody = z.infer<typeof fixedCostBody>;
