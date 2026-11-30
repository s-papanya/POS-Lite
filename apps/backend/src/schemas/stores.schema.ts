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

export const updateStoreBody = z
  .object({ name: name.optional(), note: optionalText.optional(), isActive: z.boolean().optional() })
  .refine((b) => Object.keys(b).length > 0, { message: "Nothing to update" });
