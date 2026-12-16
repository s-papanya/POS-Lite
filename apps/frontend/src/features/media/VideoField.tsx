import { useId, useState } from 'react'
import type { Media } from '../../types/api'
import { Segmented } from '../../components/ui'
import { uploadMedia } from './uploadMedia'
import { youtubeEmbedUrl, youtubeId } from './youtube'

/** What the form will save: nothing, a YouTube link as typed, or an uploaded clip. */
export type VideoValue = { mode: 'none' } | { mode: 'youtube'; url: string } | { mode: 'file'; media: Media | null }

export const MAX_VIDEO_BYTES = 100 * 1024 * 1024

interface Props {
  value: VideoValue
  onChange: (value: VideoValue) => void
  onBusyChange?: (busy: boolean) => void
}

/** A short how-to video: paste a YouTube link (recommended for long videos) or upload a clip. */
export function VideoField({ value, onChange, onBusyChange }: Props) {
  const inputId = useId()
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const uploading = progress !== null

  const setMode = (mode: VideoValue['mode']) => {
    setError(null)
    onChange(mode === 'youtube' ? { mode, url: '' } : mode === 'file' ? { mode, media: null } : { mode })
  }

  async function onFile(file: File | undefined) {
    if (!file) return
    setError(null)
    if (file.size > MAX_VIDEO_BYTES) return setError('คลิปยาวเกินไป (เกิน 100 MB) ลองตัดให้สั้นลง ไม่เกินประมาณ 1–2 นาที')
    if (!['video/mp4', 'video/quicktime'].includes(file.type)) return setError('รองรับไฟล์ MP4 หรือ MOV จากมือถือ')
    setProgress(0)
    onBusyChange?.(true)
    try {
      onChange({ mode: 'file', media: await uploadMedia('video', file, setProgress) })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'อัปโหลดไม่สำเร็จ')
    } finally {
      setProgress(null)
      onBusyChange?.(false)
    }
  }

  const ytId = value.mode === 'youtube' ? youtubeId(value.url) : null

  return (
    <div className="space-y-2">
      <span className="block text-sm font-medium text-stone-600">วิดีโอวิธีทำ (ไม่บังคับ)</span>
      <Segmented
        value={value.mode}
        onChange={setMode}
        options={[
          { value: 'none', label: 'ไม่มี' },
          { value: 'youtube', label: 'ลิงก์ YouTube' },
          { value: 'file', label: 'อัปคลิป' },
        ]}
      />

      {value.mode === 'youtube' && (
        <>
          <input
            className="field"
            type="url"
            inputMode="url"
            aria-label="ลิงก์ YouTube"
            placeholder="https://youtu.be/…"
            value={value.url}
            onChange={(e) => onChange({ mode: 'youtube', url: e.target.value })}
          />
          {value.url.trim() && !ytId && <p className="text-xs text-expense">ลิงก์นี้ไม่ใช่วิดีโอ YouTube</p>}
          {ytId && (
            <iframe
              className="aspect-video w-full rounded-xl bg-stone-200"
              src={youtubeEmbedUrl(ytId)}
              title="ตัวอย่างวิดีโอ YouTube"
              loading="lazy"
              allow="encrypted-media; picture-in-picture"
              allowFullScreen
            />
          )}
          <p className="text-xs text-stone-500">อัปขึ้น YouTube แบบ “ไม่เป็นสาธารณะ (Unlisted)” แล้วกดแชร์ → คัดลอกลิงก์มาวางที่นี่</p>
        </>
      )}

      {value.mode === 'file' && (
        <>
          {value.media && !uploading && (
            <video className="aspect-video w-full rounded-xl bg-black" src={value.media.url} controls playsInline preload="metadata" />
          )}
          {uploading ? (
            <div role="progressbar" aria-label="กำลังอัปโหลดคลิป" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-2 overflow-hidden rounded-full bg-stone-200">
                <div className="h-full bg-brand transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
              </div>
              <p className="mt-1 text-xs text-stone-500">กำลังอัปโหลด {Math.round(progress * 100)}% อย่าเพิ่งปิดหน้านี้</p>
            </div>
          ) : (
            <label
              htmlFor={inputId}
              className="block cursor-pointer rounded-xl border border-dashed border-stone-300 bg-white px-3 py-2.5 text-center text-sm font-medium text-stone-700 hover:bg-stone-50"
            >
              {value.media ? 'เปลี่ยนคลิป' : 'เลือกคลิปจากมือถือ'}
            </label>
          )}
          <input
            id={inputId}
            type="file"
            accept="video/mp4,video/quicktime"
            aria-label="เลือกคลิปวิดีโอวิธีทำ"
            className="sr-only"
            disabled={uploading}
            onChange={(e) => {
              void onFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <p className="text-xs text-stone-500">
            ไม่เกิน 100 MB (ประมาณ 1–2 นาที) · iPhone: ตั้งค่า → กล้อง → รูปแบบ → “มีความเข้ากันได้มากที่สุด” เพื่อให้เปิดได้ทุกเครื่อง
          </p>
        </>
      )}
      {error && (
        <p role="alert" className="text-xs text-expense">
          {error}
        </p>
      )}
    </div>
  )
}
