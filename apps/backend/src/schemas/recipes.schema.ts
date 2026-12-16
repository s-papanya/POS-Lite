import { z } from "zod";
import { optionalText } from "./common.schema";
import { mediaRef, youtubeId } from "./media.schema";

/** Positive quantity with at most 3 decimals, as a string like "1000" or "0.250". */
const quantity = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => /^\d{1,9}(\.\d{1,3})?$/.test(v) && Number(v) > 0, {
    message: "Quantity must be a positive number with at most 3 decimals",
  });

/** Zero or more baht, at most 2 decimals (a free ingredient, e.g. from the garden, costs 0). */
const price = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => /^\d{1,10}(\.\d{1,2})?$/.test(v), { message: "Price must be a number with at most 2 decimals" });

const name = z.string().trim().min(1).max(100);
const unit = z.string().trim().min(1).max(20);
const shortText = z
  .string()
  .trim()
  .max(100)
  .nullish()
  .transform((v) => (v ? v : null));

export const ingredientBody = z.object({
  name,
  unit,
  packSize: quantity,
  packPrice: price,
  note: optionalText,
  brand: shortText,
  shop: shortText,
  photoId: mediaRef,
});

export const recipeBody = z
  .object({
    name,
    yieldQty: quantity,
    yieldUnit: unit.default("ชิ้น"),
    sellingPrice: price
      .refine((v) => Number(v) > 0, { message: "Selling price must be positive" })
      .nullish()
      .transform((v) => v ?? null),
    note: optionalText,
    items: z
      .array(z.object({ ingredientId: z.number().int().positive(), quantity }))
      .max(100),
    photoId: mediaRef,
    steps: z
      .array(
        z.object({
          instruction: z.string().trim().min(1).max(1000),
          /** A photo or a short clip. */
          mediaId: mediaRef,
          ingredientIds: z
            .array(z.number().int().positive())
            .max(50)
            .default([])
            .refine((ids) => new Set(ids).size === ids.length, { message: "Each ingredient may appear only once" }),
        }),
      )
      .max(30)
      .default([]),
    videoId: mediaRef,
    /** A YouTube link; stored as its video id. */
    youtubeUrl: z
      .string()
      .trim()
      .max(300)
      .nullish()
      .transform((v, ctx) => {
        if (!v) return null;
        const id = youtubeId(v);
        if (!id) ctx.addIssue({ code: "custom", message: "Not a YouTube link" });
        return id;
      }),
  })
  .refine((b) => new Set(b.items.map((i) => i.ingredientId)).size === b.items.length, {
    message: "Each ingredient may appear only once",
  })
  .refine((b) => !(b.videoId && b.youtubeUrl), { message: "Give either a YouTube link or an uploaded video" })
  .refine((b) => {
    const used = new Set(b.items.map((i) => i.ingredientId));
    return b.steps.every((s) => s.ingredientIds.every((id) => used.has(id)));
  }, { message: "A step uses an ingredient that is not in the recipe" })
  .transform(({ youtubeUrl, ...b }) => ({ ...b, videoYoutubeId: youtubeUrl }));
