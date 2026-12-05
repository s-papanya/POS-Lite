import { api, ApiError } from '../../services/api'
import type { Media, UploadTarget } from '../../types/api'

/** Sends the bytes with XMLHttpRequest, which (unlike fetch) reports upload progress. */
function send(upload: UploadTarget, file: Blob, onProgress?: (fraction: number) => void): Promise<number> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open(upload.method, upload.url)
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded / e.total)
    }
    xhr.onload = () => resolve(xhr.status)
    xhr.onerror = () => reject(new Error('network'))
    if (upload.method === 'POST') {
      const form = new FormData()
      for (const [key, value] of Object.entries(upload.fields)) form.append(key, value)
      form.append('file', file) // S3 requires the file to be the last field
      xhr.send(form)
    } else {
      // Same origin as the app, so the session cookie goes along.
      xhr.setRequestHeader('Content-Type', file.type)
      xhr.send(file)
    }
  })
}

/**
 * Uploads a file: the API records it and says where to send the bytes (straight to S3 in production,
 * to the API itself in DEV), then the bytes go there. Returns the file to save with the record.
 */
export async function uploadMedia(kind: 'image' | 'video', file: Blob, onProgress?: (fraction: number) => void): Promise<Media> {
  let start: { media: Media; upload: UploadTarget }
  try {
    start = await api.post('/media/uploads', { kind, contentType: file.type, size: file.size })
  } catch (err) {
    if (err instanceof ApiError && err.status === 400) {
      const message =
        kind === 'image' ? 'ใช้ไฟล์รูปนี้ไม่ได้ (รองรับ JPG, PNG, WebP)' : 'ใช้ไฟล์วิดีโอนี้ไม่ได้ (รองรับ MP4, MOV ไม่เกิน 100 MB)'
      throw new Error(message, { cause: err })
    }
    throw err
  }

  let status: number
  try {
    status = await send(start.upload, file, onProgress)
  } catch (err) {
    throw new Error('อัปโหลดไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่', { cause: err })
  }
  if (status < 200 || status >= 300) throw new Error('อัปโหลดไม่สำเร็จ กรุณาลองใหม่')
  return start.media
}
