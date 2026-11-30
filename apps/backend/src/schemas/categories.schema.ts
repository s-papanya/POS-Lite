import { z } from "zod";

const name = z.string().trim().min(1).max(100);
export const kind = z.enum(["income", "expense"]);

export const listCategoriesQuery = z.object({
  includeInactive: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

// A subcategory takes its kind from the parent, so `kind` is only required for top-level ones.
export const createCategoryBody = z.union([
  z.object({ name, parentId: z.number().int().positive() }),
  z.object({ name, kind, parentId: z.null().optional() }),
]);

// The kind and parent of a category are fixed after creation so existing records stay consistent.
export const updateCategoryBody = z
  .object({ name: name.optional(), isActive: z.boolean().optional() })
  .refine((b) => Object.keys(b).length > 0, { message: "Nothing to update" });
