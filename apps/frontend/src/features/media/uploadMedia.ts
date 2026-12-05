import { api, ApiError } from '../../services/api'
import type { Media, UploadTarget } from '../../types/api'

/**
 * Uploads a file: the API records it and says where to send the bytes (straight to S3 in production,
 * to the API itself in DEV), then the bytes go there. Returns the file to save with the record.
 */
export async function uploadMedia(kind: 'image' | 'video', file: Blob): Promise<Media> {
  let start: { media: Media; upload: UploadTarget }
  try {
    start = await api.post('/media/uploads', { kind, contentType: file.type, size: file.size })
  } catch (err) {
    if (err instanceof ApiError && err.status === 400) {
      const message = kind === 'image' ? 'ใช้ไฟล์รูปนี้ไม่ได้ (รองรับ JPG, PNG, WebP)' : 'ใช้ไฟล์วิดีโอนี้ไม่ได้'
      throw new Error(message, { cause: err })
    }
    throw err
  }

  const { upload } = start
  let response: Response
  try {
    if (upload.method === 'POST') {
      const form = new FormData()
      for (const [key, value] of Object.entries(upload.fields)) form.append(key, value)
      form.append('file', file) // S3 requires the file to be the last field
      response = await fetch(upload.url, { method: 'POST', body: form })
    } else {
      response = await fetch(upload.url, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': file.type },
        body: file,
      })
    }
  } catch (err) {
    throw new Error('อัปโหลดไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่', { cause: err })
  }
  if (!response.ok) throw new Error('อัปโหลดไม่สำเร็จ กรุณาลองใหม่')
  return start.media
}
