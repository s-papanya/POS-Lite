import type { PaymentMethod, Transaction } from '../../types/api'
import { formatMoney } from '../../utils/format'

export const paymentMethodLabel: Record<PaymentMethod, string> = {
  cash: 'เงินสด',
  transfer: 'โอน / QR',
  card: 'บัตร',
  credit: 'เงินเชื่อ / ค้างจ่าย',
  other: 'อื่นๆ',
}

export const COMMON_UNITS = ['กก.', 'กรัม', 'ชิ้น', 'แพ็ค', 'ถุง', 'ลัง', 'ขวด', 'ลิตร', 'ถัง', 'กล่อง']
export const COMMON_CHANNELS = ['หน้าร้าน', 'Grab', 'LINE MAN', 'ShopeeFood', 'Robinhood', 'สั่งทาง LINE / โทร', 'ขายส่ง', 'ออกบูธ / งานอีเวนต์']

/** "2 กก. × 120 · ตลาดไท" or "Grab · 35 บิล" — the optional details of an entry. */
export function detailText(t: Transaction): string {
  const parts: string[] = []
  if (t.quantity) {
    const qty = `${Number(t.quantity).toLocaleString('th-TH')}${t.unit ? ` ${t.unit}` : ''}`
    parts.push(t.unitPrice ? `${qty} × ${formatMoney(t.unitPrice)}` : qty)
  }
  if (t.supplier) parts.push(t.supplier)
  if (t.channel) parts.push(t.channel)
  if (t.customerCount != null) parts.push(`${t.customerCount.toLocaleString('th-TH')} บิล`)
  return parts.join(' · ')
}
