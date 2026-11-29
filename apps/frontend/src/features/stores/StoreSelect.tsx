import { useStores } from './storesContext'

/** Header dropdown choosing which store (or all stores) the app shows. */
export function StoreSelect() {
  const { stores, selected, setSelected } = useStores()
  return (
    <select
      aria-label="เลือกร้าน"
      value={String(selected)}
      onChange={(e) => setSelected(e.target.value === 'all' ? 'all' : Number(e.target.value))}
      className="min-w-0 max-w-[60%] truncate rounded-xl border border-white/30 bg-white/15 px-3 py-1.5 text-sm font-medium text-white outline-none [&>option]:text-stone-900"
    >
      <option value="all">ทุกร้าน</option>
      {stores.map((s) => (
        <option key={s.id} value={s.id}>
          {s.name}
          {s.isActive ? '' : ' (ปิดแล้ว)'}
        </option>
      ))}
    </select>
  )
}
