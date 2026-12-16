/** An uploaded photo or video. `url` is ready for <img src> / <video src>. */
export interface Media {
  id: string
  url: string
}

/** A recipe step's picture: a photo or a short looping clip. */
export type StepMedia = Media & { kind: 'image' | 'video' }

/** How to send the file: a multipart POST with `fields` (S3), or a plain PUT of the bytes (local). */
export type UploadTarget =
  | { method: 'POST'; url: string; fields: Record<string, string> }
  | { method: 'PUT'; url: string }
