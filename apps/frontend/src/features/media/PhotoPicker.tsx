import { useId, useState } from 'react'
import type { Media } from '../../types/api'
import { resizeImage } from './resizeImage'
import { uploadMedia } from './uploadMedia'

interface Props {
  label: string
  value: Media | null
  onChange: (photo: Media | null) => void
  /** Tells the form an upload is running, so it is not saved half-way. */
  onBusyChange?: (busy: boolean) => void
}

/** Take or pick a photo; it is shrunk and uploaded right away, and saved with the form. */
export function PhotoPicker({ label, value, onChange, onBusyChange }: Props) {
  const inputId = useId()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const setUploading = (v: boolean) => {
    setBusy(v)
    onBusyChange?.(v)
  }

  async function onFile(file: File | undefined) {
    if (!file) return
    setError(null)
    setUploading(true)
    try {
      let blob: Blob
      try {
        blob = await resizeImage(file)
      } catch (err) {
        throw new Error('เปิดไฟล์รูปนี้ไม่ได้ ลองเลือกรูปอื่น', { cause: err })
      }
      onChange(await uploadMedia('image', blob))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'อัปโหลดไม่สำเร็จ')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div>
      <span className="mb-1 block text-sm font-medium text-stone-600">{label}</span>
      <div className="flex items-center gap-3">
        <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-stone-200 bg-stone-50">
          {value ? (
            <img src={value.url} alt={label} className="size-full object-cover" />
          ) : (
            <span className="text-xs text-stone-400">{busy ? 'กำลังอัป…' : 'ไม่มีรูป'}</span>
          )}
        </div>
        <div className="flex flex-col items-start gap-1.5">
          <label
            htmlFor={inputId}
            className={`cursor-pointer rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-800 hover:bg-stone-50 ${busy ? 'pointer-events-none opacity-50' : ''}`}
          >
            {busy ? 'กำลังอัปโหลด…' : value ? 'เปลี่ยนรูป' : 'ถ่าย / เลือกรูป'}
          </label>
          <input
            id={inputId}
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              void onFile(e.target.files?.[0])
              e.target.value = '' // picking the same file again still triggers a change
            }}
          />
          {value && !busy && (
            <button type="button" className="text-xs text-expense" onClick={() => onChange(null)}>
              เอารูปออก
            </button>
          )}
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
