import { z } from "zod";
import { optionalText } from "./common.schema";

const name = z.string().trim().min(1).max(100);

export const listStoresQuery = z.object({
  includeInactive: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

export const createStoreBody = z.object({ name, note: optionalText });

/** 0 = Sunday … 6 = Saturday; stored sorted and without repeats. An empty list means "no fixed days". */
const openWeekdays = z
  .array(z.number().int().min(0).max(6))
  .max(7)
  .transform((days) => [...new Set(days)].sort((a, b) => a - b));

export const updateStoreBody = z
  .object({
    name: name.optional(),
    note: optionalText.optional(),
    isActive: z.boolean().optional(),
    openWeekdays: openWeekdays.optional(),
  })
  .refine((b) => Object.keys(b).length > 0, { message: "Nothing to update" });
