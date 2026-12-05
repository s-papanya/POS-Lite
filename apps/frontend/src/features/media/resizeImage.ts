/** Longest side of a stored photo: sharp on a phone, small enough to load quickly. */
export const MAX_PHOTO_SIDE = 1600

/** Size that fits inside `max` × `max`, keeping the shape; never enlarges. */
export function fitWithin(width: number, height: number, max = MAX_PHOTO_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height))
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

/**
 * Shrinks a photo from the camera (often 4–12 MB) to about 150–400 KB before it is uploaded.
 * WebP where the browser can make it, otherwise JPEG. Also applies the photo's rotation.
 */
export async function resizeImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const { width, height } = fitWithin(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas')
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  const encode = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.82))
  // Safari ignores image/webp and returns PNG; fall back to JPEG then.
  const webp = await encode('image/webp')
  if (webp && webp.type === 'image/webp') return webp
  const jpeg = await encode('image/jpeg')
  if (!jpeg) throw new Error('encode')
  return jpeg
}
