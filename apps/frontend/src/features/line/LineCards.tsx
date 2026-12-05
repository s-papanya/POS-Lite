import { useState, type FormEvent } from 'react'
import { ApiError, api } from '../../services/api'
import { useApi } from '../../hooks/useApi'
import type { LineRecipient, LineSendResult, LineStatus, LineSummaryDay } from '../../types/api'
import { Button, Card, ErrorText, Label, Segmented } from '../../components/ui'
import { formatDateTime } from '../../utils/format'

const inputClass = 'w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 outline-none focus:border-brand'

/** Messages for this page's own errors (the shared ones are too general here). */
function lineError(err: unknown, what: 'connect' | 'send' | 'other'): string {
  if (err instanceof ApiError) {
    if (err.status === 502) return 'ติดต่อ LINE ไม่ได้ กรุณาลองใหม่'
    if (err.status === 400 && what === 'connect') return 'LINE ไม่ยอมรับรหัสนี้ ตรวจสอบ Channel secret และ Channel access token อีกครั้ง'
    if (err.status === 400 && what === 'send') return 'ยังไม่มีแชทที่เปิดรับแจ้งเตือน'
    return err.message
  }
  return 'เกิดข้อผิดพลาด กรุณาลองใหม่'
}

/** The app's address, for links inside LINE messages. */
const appUrl = () => window.location.origin

function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function run(action: () => Promise<unknown>, what: 'connect' | 'send' | 'other' = 'other') {
    setBusy(true)
    setError(null)
    try {
      await action()
      return true
    } catch (err) {
      setError(lineError(err, what))
      return false
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <Label text={label}>
      <div className="flex gap-2">
        <input readOnly value={value} className={`${inputClass} min-w-0 font-mono text-xs`} onFocus={(e) => e.target.select()} />
        <Button
          type="button"
          variant="secondary"
          className="shrink-0 px-3"
          onClick={() => {
            void navigator.clipboard?.writeText(value).then(() => setCopied(true))
          }}
        >
          {copied ? 'คัดลอกแล้ว' : 'คัดลอก'}
        </Button>
      </div>
    </Label>
  )
}

/** Step-by-step setup and the two keys from the LINE Developers console. */
export function ConnectCard({ status, onChange }: { status: LineStatus; onChange: (s: LineStatus) => void }) {
  const [secret, setSecret] = useState('')
  const [token, setToken] = useState('')
  const [editing, setEditing] = useState(!status.connected)
  const { busy, error, run } = useAction()
  const webhookUrl = `${appUrl()}/api/line/webhook`

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void run(async () => {
      onChange(
        await api.put<LineStatus>('/line/connection', {
          channelSecret: secret.trim(),
          channelAccessToken: token.trim(),
          appUrl: appUrl(),
        }),
      )
      setSecret('')
      setToken('')
      setEditing(false)
    }, 'connect')
  }

  function disconnect() {
    if (!window.confirm('ยกเลิกการเชื่อมต่อ LINE? รายชื่อแชทที่รับแจ้งเตือนจะถูกลบด้วย')) return
    void run(async () => {
      onChange(await api.delete('/line/connection').then(() => api.get<LineStatus>('/line')))
      setEditing(true)
    })
  }

  return (
    <Card className="space-y-3">
      <h2 className="font-semibold">การเชื่อมต่อ</h2>
      {status.connected && (
        <div className="rounded-xl bg-emerald-50 p-3 text-sm">
          <p className="font-medium text-income">เชื่อมต่อแล้ว ✅</p>
          <p>
            บัญชี LINE: <span className="font-medium">{status.botName}</span> ({status.botBasicId})
          </p>
          {status.addFriendUrl && (
            <a href={status.addFriendUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block font-medium text-brand underline">
              เพิ่มเพื่อนบัญชีนี้ใน LINE
            </a>
          )}
        </div>
      )}

      {editing ? (
        <form onSubmit={onSubmit} className="space-y-3">
          <ol className="list-decimal space-y-1 pl-5 text-sm text-stone-600">
            <li>
              สร้าง LINE Official Account (ฟรี) ที่{' '}
              <a href="https://manager.line.biz" target="_blank" rel="noreferrer" className="text-brand underline">
                LINE Official Account Manager
              </a>{' '}
              แล้วเปิดใช้ Messaging API ในหน้าตั้งค่า
            </li>
            <li>
              เข้า{' '}
              <a href="https://developers.line.biz/console/" target="_blank" rel="noreferrer" className="text-brand underline">
                LINE Developers Console
              </a>{' '}
              เลือก channel ของบัญชีนี้
            </li>
            <li>คัดลอก <b>Channel secret</b> (แท็บ Basic settings) และกดออก <b>Channel access token (long-lived)</b> (แท็บ Messaging API) มาวางด้านล่าง</li>
            <li>ในแท็บ Messaging API ใส่ Webhook URL ด้านล่าง แล้วเปิด <b>Use webhook</b></li>
            <li>ปิด "Auto-reply messages" ใน LINE Official Account Manager เพื่อไม่ให้บอทตอบข้อความอัตโนมัติ</li>
          </ol>
          <CopyField label="Webhook URL" value={webhookUrl} />
          <Label text="Channel secret">
            <input
              className={`${inputClass} font-mono`}
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              placeholder="ตัวอักษร 32 ตัว"
              required
            />
          </Label>
          <Label text="Channel access token (long-lived)">
            <textarea
              className={`${inputClass} font-mono text-xs`}
              rows={3}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              required
            />
          </Label>
          <p className="text-xs text-stone-500">รหัสทั้งสองเก็บไว้ที่เซิร์ฟเวอร์เท่านั้น จะไม่แสดงอีกและไม่ถูกบันทึกในบันทึกกิจกรรม</p>
          <ErrorText message={error} />
          <div className="flex gap-2">
            <Button type="submit" disabled={busy} className="flex-1">
              {busy ? 'กำลังตรวจสอบ…' : 'เชื่อมต่อ'}
            </Button>
            {status.connected && (
              <Button type="button" variant="secondary" onClick={() => setEditing(false)}>
                ยกเลิก
              </Button>
            )}
          </div>
        </form>
      ) : (
        <>
          <CopyField label="Webhook URL (ใส่ใน LINE Developers Console และเปิด Use webhook)" value={webhookUrl} />
          <ErrorText message={error} />
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => setEditing(true)}>
              เปลี่ยนรหัส
            </Button>
            <Button variant="danger" className="flex-1" disabled={busy} onClick={disconnect}>
              ยกเลิกการเชื่อมต่อ
            </Button>
          </div>
        </>
      )}
    </Card>
  )
}

const typeLabel: Record<LineRecipient['type'], string> = { user: 'คน', group: 'กลุ่ม', room: 'ห้องแชท' }

function RecipientRow({ recipient, onChange }: { recipient: LineRecipient; onChange: () => void }) {
  const { busy, error, run } = useAction()
  const [enabled, setEnabled] = useState(recipient.isEnabled)
  const name = recipient.name ?? '(ไม่มีชื่อ)'
  return (
    <li className="space-y-1 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">
            <span className="mr-1.5 rounded-full bg-stone-100 px-2 py-0.5 text-xs font-normal text-stone-600">{typeLabel[recipient.type]}</span>
            {name}
          </p>
          <p className="truncate text-xs text-stone-500">
            {!recipient.isConnected
              ? recipient.type === 'user'
                ? 'บล็อกหรือลบเพื่อนแล้ว'
                : 'บอทออกจากกลุ่มแล้ว'
              : recipient.lastSentAt
                ? `ส่งล่าสุด ${formatDateTime(recipient.lastSentAt)}`
                : 'ยังไม่เคยส่ง'}
          </p>
          {recipient.lastError && recipient.isConnected && (
            <p className="text-xs text-expense">
              ส่งไม่สำเร็จ: {recipient.lastError.includes('429') ? 'โควตาข้อความของเดือนนี้หมดแล้ว' : recipient.lastError}
            </p>
          )}
        </div>
        <label className="flex shrink-0 items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-5 accent-brand"
            checked={enabled}
            disabled={busy || !recipient.isConnected}
            onChange={(e) => {
              const isEnabled = e.target.checked
              setEnabled(isEnabled) // show it at once; undone below if saving fails
              void run(() => api.patch(`/line/recipients/${recipient.id}`, { isEnabled })).then((ok) =>
                ok ? onChange() : setEnabled(!isEnabled),
              )
            }}
          />
          รับแจ้งเตือน
        </label>
      </div>
      <div className="flex justify-end">
        <button
          type="button"
          className="text-xs text-stone-500 underline"
          disabled={busy}
          onClick={() => {
            if (window.confirm(`ลบ "${name}" ออกจากรายชื่อ?`)) {
              void run(() => api.delete(`/line/recipients/${recipient.id}`)).then((ok) => ok && onChange())
            }
          }}
        >
          ลบ
        </button>
      </div>
      <ErrorText message={error} />
    </li>
  )
}

/** Chats registered through the webhook; the admin decides which ones get notifications. */
export function RecipientsCard({ status, onChange }: { status: LineStatus; onChange: () => void }) {
  const [lineId, setLineId] = useState('')
  const { busy, error, run } = useAction()

  return (
    <Card className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">ใครได้รับแจ้งเตือน</h2>
        <Button variant="ghost" className="px-2 py-1 text-sm" onClick={onChange}>
          รีเฟรช
        </Button>
      </div>
      <p className="text-sm text-stone-600">
        ให้คนที่จะรับแจ้งเตือน<b>เพิ่มเพื่อน</b>บัญชี {status.botBasicId} หรือ<b>เชิญบัญชีเข้ากลุ่ม LINE</b> ของร้าน
        แล้วกดรีเฟรช รายชื่อจะขึ้นที่นี่ จากนั้นติ๊ก "รับแจ้งเตือน" (คนที่ไม่ได้ติ๊กจะไม่ได้รับข้อมูลยอดขาย)
      </p>
      {status.recipients.length === 0 ? (
        <p className="py-3 text-center text-sm text-stone-500">ยังไม่มีแชทที่เชื่อมต่อ</p>
      ) : (
        <ul className="divide-y divide-stone-100">
          {status.recipients.map((r) => (
            <RecipientRow key={r.id} recipient={r} onChange={onChange} />
          ))}
        </ul>
      )}
      <details className="text-sm">
        <summary className="cursor-pointer text-stone-500">เพิ่มด้วย User ID (ไม่ต้องใช้ webhook)</summary>
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void run(() => api.post('/line/recipients', { lineId: lineId.trim() })).then((ok) => {
              if (ok) {
                setLineId('')
                onChange()
              }
            })
          }}
        >
          <input
            className={`${inputClass} min-w-0 font-mono text-xs`}
            placeholder="U1234… (Your user ID ในแท็บ Basic settings)"
            value={lineId}
            onChange={(e) => setLineId(e.target.value)}
            pattern="[UCR][0-9a-f]{32}"
            title="U ตามด้วยตัวอักษร 32 ตัว"
            required
          />
          <Button type="submit" disabled={busy} className="shrink-0">
            เพิ่ม
          </Button>
        </form>
      </details>
      <ErrorText message={error} />
    </Card>
  )
}

const hours = Array.from({ length: 24 }, (_, h) => h)

/** Which notifications go out, and when the daily summary is sent. */
export function NotificationSettingsCard({ status, onChange }: { status: LineStatus; onChange: (s: LineStatus) => void }) {
  const [notifyPending, setNotifyPending] = useState(status.notifyPending)
  const [dailySummary, setDailySummary] = useState(status.dailySummary)
  const [summaryHour, setSummaryHour] = useState(status.summaryHour)
  const [summaryDay, setSummaryDay] = useState<LineSummaryDay>(status.summaryDay)
  const [reminder, setReminder] = useState(status.reminder)
  const [reminderHour, setReminderHour] = useState(status.reminderHour)
  const [saved, setSaved] = useState(false)
  const { busy, error, run } = useAction()
  const [loadedAt] = useState(() => Date.now())
  // The timer runs every hour (AWS) or every 5 minutes (server); 2 hours without it means none is set up.
  const timerNeeded = status.dailySummary || status.reminder
  const schedulerMissing = !status.schedulerSeenAt || loadedAt - Date.parse(status.schedulerSeenAt) > 2 * 3_600_000

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    setSaved(false)
    void run(async () => {
      onChange(await api.put<LineStatus>('/line/settings', { notifyPending, dailySummary, summaryHour, summaryDay, reminder, reminderHour, appUrl: appUrl() }))
      setSaved(true)
    })
  }

  return (
    <Card>
      <form onSubmit={onSubmit} className="space-y-4">
        <h2 className="font-semibold">แจ้งเตือนอะไรบ้าง</h2>
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1 size-5 accent-brand" checked={notifyPending} onChange={(e) => setNotifyPending(e.target.checked)} />
          <span>
            <span className="block font-medium">มีรายการรอตรวจ</span>
            <span className="block text-sm text-stone-500">ทันทีที่มีคนพิมพ์ข้อความแล้วมีรายการที่ระบบยังไม่รู้หมวด</span>
          </span>
        </label>
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1 size-5 accent-brand" checked={reminder} onChange={(e) => setReminder(e.target.checked)} />
          <span>
            <span className="block font-medium">เตือนให้บันทึก</span>
            <span className="block text-sm text-stone-500">
              ถ้าถึงเวลาที่ตั้งแล้วร้านไหนยังไม่มียอดขายของวันนี้ (เฉพาะวันเปิดร้าน ตั้งได้ที่ ตั้งค่า → ร้านค้า)
            </span>
          </span>
        </label>
        {reminder && (
          <div className="rounded-xl bg-stone-50 p-3">
            <Label text="เตือนเวลา (เวลาไทย)">
              <select className={inputClass} value={reminderHour} onChange={(e) => setReminderHour(Number(e.target.value))}>
                {hours.map((h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, '0')}:00 น.
                  </option>
                ))}
              </select>
            </Label>
          </div>
        )}
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1 size-5 accent-brand" checked={dailySummary} onChange={(e) => setDailySummary(e.target.checked)} />
          <span>
            <span className="block font-medium">สรุปยอดประจำวัน</span>
            <span className="block text-sm text-stone-500">รายรับ ต้นทุน กำไร/ขาดทุนของแต่ละร้าน เตือนร้านที่ยังไม่ได้บันทึก และจำนวนรายการรอตรวจ</span>
          </span>
        </label>
        {dailySummary && (
          <div className="space-y-3 rounded-xl bg-stone-50 p-3">
            <Label text="ส่งเวลา (เวลาไทย)">
              <select className={inputClass} value={summaryHour} onChange={(e) => setSummaryHour(Number(e.target.value))}>
                {hours.map((h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, '0')}:00 น.
                  </option>
                ))}
              </select>
            </Label>
            <div className="space-y-1">
              <p className="text-sm font-medium text-stone-600">สรุปของวันไหน</p>
              <Segmented
                value={summaryDay}
                onChange={setSummaryDay}
                options={[
                  { value: 'today', label: 'วันนี้ (ส่งหลังปิดร้าน)' },
                  { value: 'yesterday', label: 'เมื่อวาน (ส่งตอนเช้า)' },
                ]}
              />
            </div>
          </div>
        )}
        {timerNeeded && schedulerMissing && (
          <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-800">
            ⚠️ ยังไม่พบตัวตั้งเวลาของระบบ การเตือนให้บันทึกและสรุปประจำวันจะยังไม่ถูกส่งอัตโนมัติ ผู้ติดตั้งระบบบน AWS ต้องเปิดตัวตั้งเวลาก่อน (ดูคู่มือ deploy-aws.md หัวข้อ "LINE")
          </p>
        )}
        <ErrorText message={error} />
        <Button type="submit" disabled={busy} className="w-full">
          {saved ? 'บันทึกแล้ว ✓' : 'บันทึก'}
        </Button>
      </form>
    </Card>
  )
}

/** Test buttons and the monthly message quota. */
export function TestCard({ status }: { status: LineStatus }) {
  const { busy, error, run } = useAction()
  const [result, setResult] = useState<LineSendResult | null>(null)
  const { data: quota } = useApi('line-quota', () => api.get<{ limit: number | null; used: number }>('/line/quota'))

  const send = (path: string) =>
    void run(async () => {
      setResult(null)
      setResult(await api.post<LineSendResult>(path))
    }, 'send')

  return (
    <Card className="space-y-3">
      <h2 className="font-semibold">ทดลองส่ง</h2>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" disabled={busy} onClick={() => send('/line/test')}>
          ส่งข้อความทดสอบ
        </Button>
        <Button variant="secondary" disabled={busy} onClick={() => send('/line/daily-summary')}>
          ส่งสรุปวันนี้เลย
        </Button>
      </div>
      {result && (
        <p className={`rounded-xl p-2 text-sm ${result.failed.length ? 'bg-red-50 text-expense' : 'bg-emerald-50 text-income'}`}>
          ส่งสำเร็จ {result.sent} แชท
          {result.failed.map((f) => (
            <span key={f.name} className="block">
              ✗ {f.name}: {f.error}
            </span>
          ))}
        </p>
      )}
      <ErrorText message={error} />
      {quota && (
        <p className="text-xs text-stone-500">
          ข้อความที่ส่งเดือนนี้ {quota.used.toLocaleString('th-TH')}
          {quota.limit !== null ? ` / ${quota.limit.toLocaleString('th-TH')} (ตามแพ็กเกจ)` : ''}
          {status.dailySummary ? ' · สรุปประจำวันใช้ประมาณ 30 ข้อความต่อผู้รับต่อเดือน' : ''}
        </p>
      )}
    </Card>
  )
}
