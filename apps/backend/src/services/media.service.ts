import { randomUUID } from "node:crypto";
import * as mediaRepository from "../repositories/media.repository";
import { HttpError, notFound } from "../helpers/httpError";
import { MAX_STEP_CLIP_BYTES, MEDIA_TYPES, type MediaKind } from "../schemas/media.schema";
import * as storage from "./mediaStorage";

/** A file as the app sees it. */
export interface Media {
  id: string;
  url: string;
}

export const toMedia = (row: { id: string; key: string }): Media => ({ id: row.id, url: storage.urlFor(row.key) });

/** Records a new upload and returns where the browser should send the bytes. */
export async function startUpload(input: { kind: MediaKind; contentType: string; size: number }, userId: number) {
  const id = randomUUID();
  const ext = (MEDIA_TYPES[input.kind] as Record<string, string>)[input.contentType]!;
  const file = { id, key: `${id}.${ext}`, contentType: input.contentType, sizeBytes: input.size };
  await mediaRepository.create({ ...file, kind: input.kind, createdBy: userId });
  return { media: toMedia(file), upload: await storage.uploadTarget(file) };
}

/** Stores the bytes of an upload when files are kept on this machine (no S3 bucket). */
export async function receiveLocal(id: string, contentType: string | undefined, bytes: Buffer) {
  if (!storage.isLocal()) throw notFound("Upload");
  const row = await mediaRepository.find(id);
  if (!row) throw notFound("Upload");
  if (contentType !== row.contentType || bytes.length !== row.sizeBytes) {
    throw new HttpError(400, "File does not match the upload");
  }
  await storage.saveLocal(row.key, bytes);
}

/** A `photoId` from a request must name an uploaded image. */
export async function requireImage(id: string | null): Promise<void> {
  if (id === null) return;
  const row = await mediaRepository.find(id);
  if (!row || row.kind !== "image") throw new HttpError(400, "Unknown photo");
}

/** A `videoId` from a request must name an uploaded video. */
export async function requireVideo(id: string | null): Promise<void> {
  if (id === null) return;
  const row = await mediaRepository.find(id);
  if (!row || row.kind !== "video") throw new HttpError(400, "Unknown video");
}

/** A step's `mediaId` must name an uploaded image or a short clip. */
export async function requireStepMedia(id: string | null): Promise<void> {
  if (id === null) return;
  const row = await mediaRepository.find(id);
  if (!row) throw new HttpError(400, "Unknown photo or clip");
  if (row.kind === "video" && row.sizeBytes > MAX_STEP_CLIP_BYTES) throw new HttpError(400, "Step clip is too large");
}

/**
 * Deletes files nothing refers to, a day after upload: abandoned uploads, replaced photos, photos of
 * deleted ingredients. Runs with the hourly scheduled tasks.
 */
export async function removeUnused(now = new Date()) {
  const rows = await mediaRepository.listUnreferenced(new Date(now.getTime() - 24 * 60 * 60 * 1000));
  for (const row of rows) {
    await storage.remove(row.key);
    await mediaRepository.remove(row.id);
  }
  return { removed: rows.length };
}
