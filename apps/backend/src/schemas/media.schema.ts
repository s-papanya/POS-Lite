import { z } from "zod";

/** What may be uploaded: type → file extension, and the largest size per kind. */
export const MEDIA_TYPES = {
  image: { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" },
  video: { "video/mp4": "mp4", "video/quicktime": "mov" },
} as const;

export const MAX_BYTES = { image: 5 * 1024 * 1024, video: 100 * 1024 * 1024 } as const;

export type MediaKind = keyof typeof MEDIA_TYPES;

export const uploadBody = z
  .object({
    kind: z.enum(["image", "video"]),
    contentType: z.string(),
    size: z.number().int().positive(),
  })
  .refine((b) => b.contentType in MEDIA_TYPES[b.kind], { message: "File type not allowed", path: ["contentType"] })
  .refine((b) => b.size <= MAX_BYTES[b.kind], { message: "File is too large", path: ["size"] });

export const mediaIdParam = z.object({ id: z.uuid() });

/** `<uuid>.<ext>`: the only names stored files have. */
export const mediaKeyParam = z.object({ key: z.string().regex(/^[0-9a-f-]{36}\.(webp|jpg|png|mp4|mov)$/) });

/** Optional reference to an uploaded file in a request body. */
export const mediaRef = z
  .uuid()
  .nullish()
  .transform((v) => v ?? null);
