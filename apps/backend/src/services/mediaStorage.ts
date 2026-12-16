// Where uploaded files live. Production (AWS): a private S3 bucket that CloudFront serves at /media/*;
// the browser uploads straight to S3 with a presigned POST, so large files never pass through Lambda.
// DEV and single-server installs (no MEDIA_BUCKET): a folder on this machine, served by the API.
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "../configs/env";

/** How the browser sends the file: a multipart POST with `fields` (S3) or a plain PUT of the bytes. */
export type UploadTarget =
  | { method: "POST"; url: string; fields: Record<string, string> }
  | { method: "PUT"; url: string };

export interface StoredFile {
  id: string;
  key: string;
  contentType: string;
  sizeBytes: number;
}

const usesS3 = () => env.mediaBucket !== null;

/** Address the app uses to show a file. */
export function urlFor(key: string): string {
  return usesS3() ? `/media/${key}` : `/api/media/files/${key}`;
}

const localPath = (key: string) => path.resolve(env.mediaDir, key);
// CloudFront passes the whole path to S3, so /media/<key> is the object media/<key>.
const s3Key = (key: string) => `media/${key}`;

// The S3 SDK is loaded only when a bucket is configured, so DEV and tests never need AWS.
let s3: Promise<typeof import("@aws-sdk/client-s3") & { client: import("@aws-sdk/client-s3").S3Client }> | undefined;
function s3Client() {
  s3 ??= import("@aws-sdk/client-s3").then((mod) => ({ ...mod, client: new mod.S3Client({}) }));
  return s3;
}

/** Upload instructions for one file. The signed policy fixes the key, the type and the exact size. */
export async function uploadTarget(file: StoredFile): Promise<UploadTarget> {
  if (!usesS3()) return { method: "PUT", url: `/api/media/local/${file.id}` };
  const { client } = await s3Client();
  const { createPresignedPost } = await import("@aws-sdk/s3-presigned-post");
  const { url, fields } = await createPresignedPost(client, {
    Bucket: env.mediaBucket!,
    Key: s3Key(file.key),
    Conditions: [
      ["content-length-range", file.sizeBytes, file.sizeBytes],
      ["eq", "$Content-Type", file.contentType],
      ["eq", "$Cache-Control", "public, max-age=31536000, immutable"],
    ],
    Fields: { "Content-Type": file.contentType, "Cache-Control": "public, max-age=31536000, immutable" },
    Expires: 15 * 60,
  });
  return { method: "POST", url, fields };
}

/** Saves the bytes of a local upload (only without a bucket). */
export async function saveLocal(key: string, bytes: Buffer): Promise<void> {
  await mkdir(path.resolve(env.mediaDir), { recursive: true });
  await writeFile(localPath(key), bytes);
}

/** Absolute path of a local file, for sending it back. */
export const localFile = localPath;

export const isLocal = () => !usesS3();

/** Deletes a stored file; a file that is already gone is not an error. */
export async function remove(key: string): Promise<void> {
  if (!usesS3()) {
    await rm(localPath(key), { force: true });
    return;
  }
  const { client, DeleteObjectCommand } = await s3Client();
  await client.send(new DeleteObjectCommand({ Bucket: env.mediaBucket!, Key: s3Key(key) }));
}
