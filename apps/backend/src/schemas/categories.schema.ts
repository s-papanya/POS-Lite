import { z } from "zod";

const name = z.string().trim().min(1).max(100);
export const kind = z.enum(["income", "expense"]);

export const listCategoriesQuery = z.object({
  includeInactive: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

export const createCategoryBody = z.object({ name, kind });

// The kind of a category is fixed after creation so existing records stay consistent.
export const updateCategoryBody = z
  .object({ name: name.optional(), isActive: z.boolean().optional() })
  .refine((b) => Object.keys(b).length > 0, { message: "Nothing to update" });
