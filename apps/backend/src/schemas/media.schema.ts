import { z } from "zod";

/** What may be uploaded: type → file extension, and the largest size per kind. */
export const MEDIA_TYPES = {
  image: { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" },
  video: { "video/mp4": "mp4", "video/quicktime": "mov" },
} as const;

export const MAX_BYTES = { image: 5 * 1024 * 1024, video: 100 * 1024 * 1024 } as const;

/** A step's clip loops like a GIF, so it is kept short: ~15 s in the app, this many bytes here. */
export const MAX_STEP_CLIP_BYTES = 20 * 1024 * 1024;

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

/**
 * The 11-character video id of a YouTube link, or null if it is not one. Accepts youtu.be/ID and
 * youtube.com/watch?v=ID, /shorts/ID, /embed/ID, /live/ID (www., m. and music. too).
 */
export function youtubeId(link: string): string | null {
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(link.trim()) ? link.trim() : `https://${link.trim()}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  const parts = url.pathname.split("/").filter(Boolean);
  let id: string | null | undefined = null;
  if (host === "youtu.be") id = parts[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (parts[0] === "watch") id = url.searchParams.get("v");
    else if (["shorts", "embed", "live", "v"].includes(parts[0] ?? "")) id = parts[1];
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

/** Optional reference to an uploaded file in a request body. */
export const mediaRef = z
  .uuid()
  .nullish()
  .transform((v) => v ?? null);
