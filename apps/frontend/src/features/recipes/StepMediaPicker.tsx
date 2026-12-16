import { useId, useState } from 'react'
import type { StepMedia } from '../../types/api'
import { clipDuration } from '../media/clipDuration'
import { resizeImage } from '../media/resizeImage'
import { uploadMedia } from '../media/uploadMedia'
import { clipSrc, clipTooLong, MAX_STEP_CLIP_BYTES, MAX_STEP_CLIP_SECONDS } from './stepClip'

interface Props {
  /** The step's number as shown (1, 2, …). */
  step: number
  value: StepMedia | null
  onChange: (media: StepMedia | null) => void
  onBusyChange?: (busy: boolean) => void
}

const pickerClass = 'cursor-pointer rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-800 hover:bg-stone-50'

/** A step's picture: a photo, or a short clip (≤ 15 s) that loops without sound like a GIF. */
export function StepMediaPicker({ step, value, onChange, onBusyChange }: Props) {
  const name = `ขั้นที่ ${step}`
  const photoInput = useId()
  const clipInput = useId()
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const busy = progress !== null

  async function run(upload: () => Promise<StepMedia>) {
    setError(null)
    setProgress(0)
    onBusyChange?.(true)
    try {
      onChange(await upload())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'อัปโหลดไม่สำเร็จ')
    } finally {
      setProgress(null)
      onBusyChange?.(false)
    }
  }

  function onPhoto(file: File | undefined) {
    if (!file) return
    void run(async () => {
      let blob: Blob
      try {
        blob = await resizeImage(file)
      } catch (err) {
        throw new Error('เปิดไฟล์รูปนี้ไม่ได้ ลองเลือกรูปอื่น', { cause: err })
      }
      return { kind: 'image', ...(await uploadMedia('image', blob)) }
    })
  }

  async function onClip(file: File | undefined) {
    if (!file) return
    setError(null)
    if (!['video/mp4', 'video/quicktime'].includes(file.type)) return setError('รองรับคลิป MP4 หรือ MOV จากมือถือ')
    const seconds = await clipDuration(file)
    if (clipTooLong(seconds)) {
      return setError(`คลิปยาว ${Math.round(seconds!)} วินาที ใช้ได้ไม่เกิน ${MAX_STEP_CLIP_SECONDS} วินาที ลองตัดให้สั้นลง`)
    }
    if (file.size > MAX_STEP_CLIP_BYTES) return setError('คลิปใหญ่เกิน 20 MB ลองตัดให้สั้นลง')
    void run(async () => ({ kind: 'video', ...(await uploadMedia('video', file, setProgress)) }))
  }

  return (
    <div>
      <span className="mb-1 block text-sm font-medium text-stone-600">รูปหรือคลิป{name}</span>
      <div className="flex items-center gap-3">
        <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-stone-200 bg-stone-50">
          {value && !busy ? (
            value.kind === 'video' ? (
              <video src={clipSrc(value.url)} aria-label={`คลิป${name}`} className="size-full object-cover" muted loop autoPlay playsInline />
            ) : (
              <img src={value.url} alt={`รูป${name}`} className="size-full object-cover" />
            )
          ) : (
            <span className="text-xs text-stone-400">{busy ? 'กำลังอัป…' : 'ไม่มีรูป'}</span>
          )}
        </div>
        <div className="flex flex-col items-start gap-1.5">
          {busy ? (
            <div role="progressbar" aria-label={`กำลังอัปโหลด${name}`} aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} className="w-32">
              <div className="h-2 overflow-hidden rounded-full bg-stone-200">
                <div className="h-full bg-brand transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
              </div>
              <p className="mt-1 text-xs text-stone-500">กำลังอัปโหลด {Math.round(progress * 100)}%</p>
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              <label htmlFor={photoInput} className={pickerClass}>
                รูป
              </label>
              <label htmlFor={clipInput} className={pickerClass}>
                คลิปสั้น
              </label>
            </div>
          )}
          <input
            id={photoInput}
            type="file"
            accept="image/*"
            aria-label={`เลือกรูป${name}`}
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              onPhoto(e.target.files?.[0])
              e.target.value = '' // picking the same file again still triggers a change
            }}
          />
          <input
            id={clipInput}
            type="file"
            accept="video/mp4,video/quicktime"
            aria-label={`เลือกคลิป${name}`}
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              void onClip(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          {value && !busy && (
            <button type="button" className="text-xs text-expense" onClick={() => onChange(null)}>
              เอา{value.kind === 'video' ? 'คลิป' : 'รูป'}ออก
            </button>
          )}
          {!value && !busy && <span className="text-xs text-stone-500">คลิปไม่เกิน {MAX_STEP_CLIP_SECONDS} วินาที เล่นวนแบบไม่มีเสียง</span>}
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-1 text-xs text-expense">
          {error}
        </p>
      )}
    </div>
  )
}
