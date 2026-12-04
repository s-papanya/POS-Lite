import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api } from '../../services/api'
import { useApi } from '../../hooks/useApi'
import type { AuditAction, AuditEntity, AuditLog, ManagedUser } from '../../types/api'
import { Button, Card, ErrorText, Label, Loading, MonthStepper, PageTitle } from '../../components/ui'
import { useAuth } from '../../features/auth/authContext'
import { useStores } from '../../features/stores/storesContext'
import { paymentMethodLabel } from '../../features/transactions/details'
import { addDays, dateOfTimestamp, formatDate, formatMoney, formatTime, monthOf, monthRange, todayISO } from '../../utils/format'

const actionLabel: Record<AuditAction, { text: string; className: string }> = {
  create: { text: 'เพิ่ม', className: 'bg-emerald-50 text-income' },
  update: { text: 'แก้ไข', className: 'bg-amber-50 text-amber-800' },
  delete: { text: 'ลบ', className: 'bg-red-50 text-expense' },
}

const entityLabel: Record<AuditEntity, string> = {
  transaction: 'รายการ',
  fixed_cost: 'ค่าใช้จ่ายประจำ',
  store: 'ร้าน',
  category: 'หมวด',
  user: 'ผู้ใช้',
  ingredient: 'วัตถุดิบ',
  recipe: 'สูตร',
  line: 'แจ้งเตือน LINE',
}

// Fields shown in the change details, in this order. Ids and internal fields are left out.
const fieldLabel: Record<string, string> = {
  storeName: 'ร้าน',
  date: 'วันที่',
  kind: 'ประเภท',
  categoryName: 'หมวด',
  amount: 'จำนวนเงิน',
  quantity: 'จำนวน',
  unit: 'หน่วย',
  unitPrice: 'ราคา/หน่วย',
  supplier: 'ซื้อจาก',
  channel: 'ช่องทางขาย',
  customerCount: 'จำนวนบิล',
  paymentMethod: 'ชำระด้วย',
  note: 'หมายเหตุ',
  name: 'ชื่อ',
  username: 'ชื่อผู้ใช้',
  displayName: 'ชื่อที่แสดง',
  role: 'สิทธิ์',
  period: 'รอบ',
  rate: 'อัตรา (%)',
  openDaysOnly: 'เฉพาะวันที่เปิดร้าน',
  startDate: 'เริ่ม',
  endDate: 'สิ้นสุด',
  isActive: 'ใช้งาน',
  packSize: 'ขนาดที่ซื้อ',
  packPrice: 'ราคาที่ซื้อ',
  yieldQty: 'ทำได้ต่อครั้ง',
  yieldUnit: 'หน่วยที่ทำได้',
  sellingPrice: 'ราคาขาย',
}

const valueLabels: Record<string, Record<string, string>> = {
  kind: { income: 'รายรับ', expense: 'รายจ่าย' },
  role: { admin: 'ผู้ดูแล', member: 'ผู้ใช้' },
  period: { daily: 'ต่อวัน', monthly: 'ต่อเดือน', percent_of_sales: '% ของยอดขาย' },
  paymentMethod: paymentMethodLabel,
}

function show(field: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'boolean') return value ? 'ใช่' : 'ไม่'
  if (valueLabels[field]) return valueLabels[field][String(value)] ?? String(value)
  if (field === 'amount' || field === 'unitPrice' || field === 'packPrice' || field === 'sellingPrice') return `${formatMoney(String(value))} บาท`
  return String(value)
}

function Changes({ log }: { log: AuditLog }) {
  const fields = Object.keys(fieldLabel).filter((f) => {
    const before = log.before?.[f]
    const after = log.after?.[f]
    if (log.action === 'update') return JSON.stringify(before ?? null) !== JSON.stringify(after ?? null)
    return (log.after ?? log.before)?.[f] !== undefined && (log.after ?? log.before)?.[f] !== null
  })
  if (fields.length === 0) {
    return <p className="text-xs text-stone-500">ไม่มีข้อมูลที่เปลี่ยน (เช่น เปลี่ยนรหัสผ่าน)</p>
  }
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
      {fields.map((f) => (
        <div key={f} className="contents">
          <dt className="text-stone-500">{fieldLabel[f]}</dt>
          <dd className="min-w-0 break-words">
            {log.action === 'update' ? (
              <>
                <span className="text-stone-400 line-through">{show(f, log.before?.[f])}</span>
                {' → '}
                <span className="font-medium">{show(f, log.after?.[f])}</span>
              </>
            ) : (
              show(f, (log.after ?? log.before)?.[f])
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function LogRow({ log }: { log: AuditLog }) {
  const [open, setOpen] = useState(false)
  const action = actionLabel[log.action]
  return (
    <li className="py-2.5">
      <button type="button" className="w-full text-left" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <div className="flex items-start gap-3">
          <span className="w-12 shrink-0 pt-0.5 text-sm tabular-nums text-stone-500">{formatTime(log.createdAt)}</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm">
              <span className="font-semibold">{log.userName}</span>{' '}
              <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${action.className}`}>{action.text}</span>{' '}
              <span className="text-stone-500">{entityLabel[log.entity]}</span>
            </p>
            <p className="truncate text-sm text-stone-700">{log.summary}</p>
            {log.storeName && <p className="text-xs text-stone-400">{log.storeName}</p>}
          </div>
          <span className="pt-0.5 text-xs text-stone-400">{open ? '▲' : '▼'}</span>
        </div>
      </button>
      {open && (
        <div className="ml-15 mt-2 space-y-2 rounded-xl bg-stone-50 p-2.5">
          <Changes log={log} />
          {log.entity === 'transaction' && log.action !== 'delete' && (
            <Link to={`/transactions/${log.entityId}`} className="inline-block text-xs font-medium text-brand">
              เปิดรายการนี้ →
            </Link>
          )}
        </div>
      )}
    </li>
  )
}

function groupByDay(logs: AuditLog[]) {
  const groups = new Map<string, AuditLog[]>()
  for (const log of logs) {
    const day = dateOfTimestamp(log.createdAt)
    groups.set(day, [...(groups.get(day) ?? []), log])
  }
  return [...groups.entries()]
}

export function ActivityPage() {
  const isAdmin = useAuth().user?.role === 'admin'
  const { selectedStoreId } = useStores()
  const [params, setParams] = useSearchParams()
  const entityId = params.get('entityId')
  const [month, setMonth] = useState(() => monthOf(todayISO()))
  const [userId, setUserId] = useState('')
  const [entity, setEntity] = useState<AuditEntity | ''>((params.get('entity') as AuditEntity | null) ?? '')

  // The history of a single entry covers the last ~13 months; otherwise one month at a time.
  const range = entityId ? { from: addDays(todayISO(), -398), to: todayISO() } : monthRange(month)
  const query = {
    ...range,
    userId,
    entity,
    entityId,
    storeId: entityId ? undefined : selectedStoreId,
  }
  const key = isAdmin ? `audit:${JSON.stringify(query)}` : null
  const { data, error, loading } = useApi(key, () => api.get<{ logs: AuditLog[] }>('/audit-logs', query))
  const users = useApi(isAdmin ? 'users' : null, () => api.get<{ users: ManagedUser[] }>('/users'))

  if (!isAdmin) return <p className="py-8 text-center text-stone-500">เฉพาะผู้ดูแลเท่านั้น</p>

  return (
    <>
      <PageTitle>บันทึกกิจกรรม</PageTitle>
      <p className="-mt-2 text-sm text-stone-500">ใครเพิ่ม แก้ไข หรือลบอะไร เมื่อไหร่ · แตะแต่ละแถวเพื่อดูรายละเอียด</p>

      {entityId ? (
        <Card className="flex items-center justify-between gap-2 text-sm">
          <span>ประวัติของรายการ #{entityId}</span>
          <Button variant="ghost" className="px-2 py-1 text-sm" onClick={() => setParams({})}>
            ดูทั้งหมด
          </Button>
        </Card>
      ) : (
        <>
          <MonthStepper month={month} onChange={setMonth} />
          <div className="grid grid-cols-2 gap-3">
            <Label text="ผู้ใช้">
              <select className="field" value={userId} onChange={(e) => setUserId(e.target.value)}>
                <option value="">ทุกคน</option>
                {users.data?.users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.displayName}
                  </option>
                ))}
              </select>
            </Label>
            <Label text="ประเภท">
              <select className="field" value={entity} onChange={(e) => setEntity(e.target.value as AuditEntity | '')}>
                <option value="">ทั้งหมด</option>
                {Object.entries(entityLabel).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Label>
          </div>
        </>
      )}

      <ErrorText message={error} />
      {loading && <Loading />}
      {data && data.logs.length === 0 && <p className="py-8 text-center text-stone-500">ยังไม่มีกิจกรรม</p>}
      {data &&
        groupByDay(data.logs).map(([day, logs]) => (
          <Card key={day} className="pb-1">
            <h2 className="text-sm font-semibold text-stone-600">{formatDate(day)}</h2>
            <ul className="divide-y divide-stone-100">
              {logs.map((log) => (
                <LogRow key={log.id} log={log} />
              ))}
            </ul>
          </Card>
        ))}
      {data && data.logs.length >= 500 && (
        <p className="text-center text-xs text-stone-500">แสดง 500 รายการล่าสุด · เลือกผู้ใช้หรือประเภทเพื่อกรอง</p>
      )}
      <p className="text-center text-xs text-stone-400">
        บันทึกกิจกรรมเริ่มเก็บตั้งแต่อัปเดตเวอร์ชันนี้ · รายการเก่ายังเห็นได้ว่าใครบันทึกและเวลาใดในหน้ารายการ
      </p>
    </>
  )
}
