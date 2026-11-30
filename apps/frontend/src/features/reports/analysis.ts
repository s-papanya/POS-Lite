// Rule-based business analysis for a period. Numbers here are for display only (approximate
// floating point is fine); the money totals themselves come exact from the API.
import type { CategoryReport, DailyReport, Transaction } from '../../types/api'
import { formatMoney, formatPercent } from '../../utils/format'

export type Tone = 'good' | 'warn' | 'bad' | 'info'

export interface Insight {
  tone: Tone
  /** The marketing / management principle the advice is based on. */
  principle: string
  title: string
  detail: string
  /** Concrete next steps. */
  actions?: string[]
}

export interface Kpi {
  label: string
  value: string
  hint?: string
  tone?: Tone
}

export interface Share {
  name: string
  value: number
}

export interface Analysis {
  kpis: Kpi[]
  insights: Insight[]
  channels: Share[]
  suppliers: Share[]
}

const WEEKDAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์']
const baht = (n: number) => `${formatMoney(Math.round(n))} บาท`
const n = (s: string) => Number(s)

function weekday(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).getDay()
}

function sumBy<T>(items: T[], key: (t: T) => string | null, value: (t: T) => number): Share[] {
  const map = new Map<string, number>()
  for (const item of items) {
    const k = key(item)
    if (k) map.set(k, (map.get(k) ?? 0) + value(item))
  }
  return [...map.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
}

const growth = (now: number, before: number) => (before > 0 ? (now - before) / before : null)

export function analyze(input: {
  daily: DailyReport
  previous: DailyReport | null
  expenses: CategoryReport['categories']
  transactions: Transaction[]
}): Analysis {
  const { daily, previous, expenses, transactions } = input
  const t = daily.total
  const income = n(t.income)
  const totalCost = n(t.totalCost)
  const profit = n(t.profit)
  // Variable costs grow with sales: recorded purchases (ingredients, packaging, …) and fixed costs
  // charged as a % of sales. Per-day and per-month fixed costs are treated as fixed.
  const variable = n(t.expense) + n(t.salesLinkedCost)
  const fixed = n(t.fixedCost) - n(t.salesLinkedCost)

  const openDays = daily.days.filter((d) => n(d.income) > 0)
  const avgDailySales = openDays.length ? income / openDays.length : 0
  const cmRatio = income > 0 ? (income - variable) / income : null
  const breakEven = cmRatio && cmRatio > 0 ? fixed / cmRatio : null
  const breakEvenPerDay = breakEven !== null && openDays.length ? breakEven / openDays.length : null
  const netMargin = income > 0 ? profit / income : null

  const incomes = transactions.filter((x) => x.kind === 'income')
  const purchases = transactions.filter((x) => x.kind === 'expense')
  const withCustomers = incomes.filter((x) => x.customerCount && x.customerCount > 0)
  const customers = withCustomers.reduce((s, x) => s + (x.customerCount ?? 0), 0)
  const ticket = customers > 0 ? withCustomers.reduce((s, x) => s + n(x.amount), 0) / customers : null

  const channels = incomes.some((x) => x.channel)
    ? sumBy(incomes, (x) => x.channel ?? 'ไม่ระบุช่องทาง', (x) => n(x.amount))
    : []
  const suppliers = sumBy(purchases, (x) => x.supplier, (x) => n(x.amount))

  const insights: Insight[] = []
  const kpis: Kpi[] = []

  // ---- KPIs ---------------------------------------------------------------------------------
  kpis.push({
    label: 'อัตรากำไรสุทธิ',
    value: netMargin === null ? '—' : formatPercent(netMargin, 1),
    hint: 'กำไร ÷ ยอดขาย',
    tone: netMargin === null ? 'info' : netMargin < 0 ? 'bad' : netMargin < 0.1 ? 'warn' : 'good',
  })
  kpis.push({
    label: 'ยอดขายเฉลี่ย/วัน',
    value: openDays.length ? formatMoney(Math.round(avgDailySales)) : '—',
    hint: `เปิดขาย ${openDays.length} จาก ${daily.days.length} วัน`,
  })
  kpis.push({
    label: 'จุดคุ้มทุน/วัน',
    value: breakEvenPerDay === null ? '—' : formatMoney(Math.round(breakEvenPerDay)),
    hint: 'ยอดขายต่อวันที่ต้องได้',
    tone: breakEvenPerDay === null ? 'info' : avgDailySales >= breakEvenPerDay ? 'good' : 'bad',
  })
  kpis.push({
    label: 'ยอดเฉลี่ยต่อบิล',
    value: ticket === null ? '—' : formatMoney(Math.round(ticket)),
    hint: ticket === null ? 'กรอก “จำนวนบิล” ตอนบันทึกยอดขาย' : `${customers.toLocaleString('th-TH')} บิล`,
  })

  if (income === 0 && totalCost === 0) return { kpis, insights, channels, suppliers }

  // ---- Profitability ------------------------------------------------------------------------
  if (income === 0) {
    insights.push({
      tone: 'bad',
      principle: 'กำไรขาดทุน',
      title: 'ยังไม่มียอดขายในช่วงนี้',
      detail: `มีต้นทุน ${baht(totalCost)} แต่ยังไม่มีรายรับ ตรวจสอบว่าได้บันทึกยอดขายครบหรือยัง`,
    })
  } else if (netMargin !== null) {
    insights.push(
      netMargin < 0
        ? {
            tone: 'bad',
            principle: 'กำไรขาดทุน',
            title: `ขาดทุน ${baht(-profit)} (${formatPercent(netMargin, 1)} ของยอดขาย)`,
            detail: 'ต้นทุนสูงกว่ารายรับ ต้องเพิ่มยอดขาย ปรับราคา หรือลดต้นทุนหลัก (ดูหัวข้อด้านล่าง)',
          }
        : {
            tone: netMargin < 0.1 ? 'warn' : 'good',
            principle: 'กำไรขาดทุน',
            title: `กำไร ${formatPercent(netMargin, 1)} ของยอดขาย`,
            detail:
              netMargin < 0.1
                ? 'กำไรบาง ร้านอาหาร/ร้านค้าปลีกทั่วไปมักตั้งเป้ากำไรสุทธิราว 10–20% ถ้ายอดขายตกเล็กน้อยอาจขาดทุนได้'
                : 'อยู่ในเกณฑ์ดี (ร้านทั่วไปมักได้ราว 10–20%) รักษาต้นทุนให้คงที่และหาทางเพิ่มยอดขาย',
          },
    )
  }

  // ---- Break-even (cost-volume-profit) --------------------------------------------------------
  if (breakEven !== null && breakEvenPerDay !== null && income > 0) {
    const safety = (income - breakEven) / income
    insights.push({
      tone: safety >= 0.2 ? 'good' : safety >= 0 ? 'warn' : 'bad',
      principle: 'จุดคุ้มทุน (CVP Analysis)',
      title: `ต้องขายเฉลี่ย ${baht(breakEvenPerDay)}/วัน จึงจะคุ้มทุน`,
      detail:
        `ทุก 100 บาทที่ขายได้ เหลือไว้จ่ายค่าใช้จ่ายคงที่ ${Math.round((cmRatio ?? 0) * 100)} บาท ` +
        `(ค่าใช้จ่ายคงที่ ${baht(fixed)}) ตอนนี้ขายเฉลี่ย ${baht(avgDailySales)}/วัน ` +
        (safety >= 0
          ? `สูงกว่าจุดคุ้มทุน ${formatPercent(safety)} (ส่วนเผื่อความปลอดภัย)`
          : `ยังต่ำกว่าจุดคุ้มทุน ${formatPercent(-safety)}`),
      actions:
        safety < 0.2
          ? ['เพิ่มจำนวนลูกค้าต่อวัน (โปรโมชัน รีวิว โซเชียล)', 'เพิ่มส่วนต่างต่อชิ้น: ปรับราคาเมนูขายดีเล็กน้อย หรือลดต้นทุนวัตถุดิบ']
          : undefined,
    })
  }

  // ---- Cost of goods vs. sales --------------------------------------------------------------
  const raw = expenses.find((c) => c.name.includes('วัตถุดิบ'))
  if (raw && income > 0) {
    const ratio = n(raw.total) / income
    insights.push({
      tone: ratio > 0.4 ? 'bad' : ratio > 0.35 ? 'warn' : 'good',
      principle: '4P: Price (ราคา) · Food Cost %',
      title: `ต้นทุนวัตถุดิบ ${formatPercent(ratio, 1)} ของยอดขาย`,
      detail:
        ratio > 0.35
          ? 'สูงกว่าเกณฑ์ทั่วไปของร้านอาหาร (ราว 25–35%) ราคาขายอาจต่ำเกินไปเมื่อเทียบกับต้นทุน หรือมีของเสียมาก'
          : 'อยู่ในเกณฑ์ทั่วไปของร้านอาหาร (ราว 25–35%)',
      actions:
        ratio > 0.35
          ? [
              'คำนวณต้นทุนต่อจาน แล้วปรับราคาเมนูที่ต้นทุนสูงแต่ขายดี',
              'ใช้จิตวิทยาราคา เช่น 59 / 89 บาท หรือทำเมนูชุดที่กำไรดีกว่า',
              'เทียบราคาซัพพลายเออร์ ซื้อจำนวนมากในของที่เก็บได้ และลดของเสีย',
            ]
          : undefined,
    })
  }

  // ---- Pareto 80/20 -------------------------------------------------------------------------
  const costTotal = expenses.reduce((s, c) => s + n(c.total), 0)
  if (expenses.length >= 3 && costTotal > 0) {
    let cumulative = 0
    const top: string[] = []
    for (const c of expenses) {
      cumulative += n(c.total)
      top.push(c.name)
      if (cumulative / costTotal >= 0.8) break
    }
    insights.push({
      tone: 'info',
      principle: 'กฎ 80/20 (Pareto)',
      title: `${top.length} จาก ${expenses.length} หมวด คิดเป็น ${formatPercent(cumulative / costTotal)} ของต้นทุน`,
      detail: `ลดต้นทุนให้ได้ผลมากที่สุดโดยโฟกัสที่: ${top.join(', ')} ก่อน หมวดเล็กๆ ที่เหลือส่งผลต่อกำไรน้อย`,
    })
  }

  // ---- Fixed-cost burden (operating leverage) -----------------------------------------------
  if (income > 0 && fixed / income > 0.4) {
    insights.push({
      tone: 'warn',
      principle: 'ต้นทุนคงที่สูง (Operating Leverage)',
      title: `ค่าใช้จ่ายคงที่ ${formatPercent(fixed / income)} ของยอดขาย`,
      detail: 'ค่าแรง ค่าเช่า ฯลฯ ต้องจ่ายแม้ขายไม่ได้ ร้านแบบนี้กำไรเพิ่มเร็วเมื่อยอดขายเพิ่ม จึงควรเน้นดึงลูกค้าให้มากขึ้น',
      actions: ['ทำการตลาดเพื่อเพิ่มจำนวนลูกค้า (Facebook/TikTok, Google Maps, รีวิว)', 'ใช้ช่วงเวลาที่ร้านว่าง เช่น รับออเดอร์ล่วงหน้า หรือเปิดขายเดลิเวอรี่'],
    })
  }

  // ---- Trend vs previous period ---------------------------------------------------------------
  if (previous) {
    const salesGrowth = growth(income, n(previous.total.income))
    const costGrowth = growth(totalCost, n(previous.total.totalCost))
    if (salesGrowth !== null && costGrowth !== null) {
      const costOutpacing = costGrowth > salesGrowth + 0.05
      insights.push({
        tone: costOutpacing ? 'warn' : salesGrowth >= 0 ? 'good' : 'warn',
        principle: 'แนวโน้ม (เทียบช่วงก่อนหน้า)',
        title: `ยอดขาย ${salesGrowth >= 0 ? '+' : ''}${formatPercent(salesGrowth, 1)} · ต้นทุน ${costGrowth >= 0 ? '+' : ''}${formatPercent(costGrowth, 1)}`,
        detail:
          `เทียบกับช่วงเดียวกันของเดือนก่อน (${baht(n(previous.total.income))} → ${baht(income)}) ` +
          (costOutpacing
            ? 'ต้นทุนโตเร็วกว่ายอดขาย ตรวจราคาวัตถุดิบที่ขึ้น หรือของเสีย'
            : salesGrowth >= 0
              ? 'ยอดขายเติบโตดี'
              : 'ยอดขายลดลง ลองหาสาเหตุ เช่น ฤดูกาล คู่แข่ง หรือวันหยุด'),
      })
    }
  }

  // ---- Day-of-week demand ---------------------------------------------------------------------
  const byWeekday = new Map<number, { sum: number; days: number }>()
  for (const d of openDays) {
    const w = weekday(d.date)
    const cur = byWeekday.get(w) ?? { sum: 0, days: 0 }
    byWeekday.set(w, { sum: cur.sum + n(d.income), days: cur.days + 1 })
  }
  const weekdayAvg = [...byWeekday.entries()].map(([w, v]) => ({ w, avg: v.sum / v.days }))
  if (weekdayAvg.length >= 4 && openDays.length >= 10) {
    weekdayAvg.sort((a, b) => b.avg - a.avg)
    const best = weekdayAvg[0]
    const worst = weekdayAvg[weekdayAvg.length - 1]
    const gap = best.avg > 0 ? 1 - worst.avg / best.avg : 0
    insights.push({
      tone: gap > 0.3 ? 'warn' : 'info',
      principle: '4P: Promotion · ขายตามช่วงความต้องการ',
      title: `ขายดีสุดวัน${WEEKDAYS[best.w]} · เงียบสุดวัน${WEEKDAYS[worst.w]}`,
      detail: `เฉลี่ยวัน${WEEKDAYS[best.w]} ${baht(best.avg)} เทียบวัน${WEEKDAYS[worst.w]} ${baht(worst.avg)} (ต่างกัน ${formatPercent(gap)})`,
      actions:
        gap > 0.3
          ? [
              `จัดโปรเฉพาะวัน${WEEKDAYS[worst.w]} เช่น ลดราคาเมนูชุด ซื้อ 2 แถม 1 หรือสะสมแต้ม`,
              `เตรียมวัตถุดิบและคนให้พอในวัน${WEEKDAYS[best.w]} และซื้อน้อยลงในวันเงียบเพื่อลดของเสีย`,
            ]
          : undefined,
    })
  }

  // ---- Average ticket ------------------------------------------------------------------------
  if (ticket !== null) {
    insights.push({
      tone: 'info',
      principle: 'เพิ่มยอดต่อบิล (Upsell / Cross-sell)',
      title: `ลูกค้าจ่ายเฉลี่ย ${baht(ticket)} ต่อบิล`,
      detail: `ถ้าเพิ่มยอดต่อบิลได้ 10% (อีก ${baht(ticket * 0.1)}) จะได้ยอดขายเพิ่มราว ${baht(customers * ticket * 0.1)} ในช่วงนี้ โดยไม่ต้องหาลูกค้าใหม่`,
      actions: ['เสนอเพิ่มเครื่องดื่ม/ของหวาน ณ จุดชำระเงิน', 'ทำเมนูชุด (bundle) ที่คุ้มกว่าสั่งแยก', 'ตั้งขั้นต่ำรับของแถมหรือส่งฟรี'],
    })
  } else if (incomes.length > 0) {
    insights.push({
      tone: 'info',
      principle: 'ข้อมูลเพื่อการตลาด',
      title: 'บันทึกจำนวนบิลและช่องทางขายเพื่อการวิเคราะห์ที่ละเอียดขึ้น',
      detail: 'ตอนบันทึกยอดขาย กด “รายละเอียดเพิ่มเติม” แล้วกรอกจำนวนบิลและช่องทาง (หน้าร้าน, Grab, LINE MAN ฯลฯ) ระบบจะคำนวณยอดเฉลี่ยต่อบิลและสัดส่วนช่องทางให้',
    })
  }

  // ---- Sales channels (Place) ------------------------------------------------------------------
  const channelTotal = channels.reduce((s, c) => s + c.value, 0)
  if (channels.length > 0 && channelTotal > 0) {
    const main = channels[0]
    const share = main.value / channelTotal
    insights.push({
      tone: share > 0.8 ? 'warn' : 'good',
      principle: '4P: Place (ช่องทางจำหน่าย)',
      title: `ช่องทางหลัก: ${main.name} ${formatPercent(share)} ของยอดขาย`,
      detail:
        share > 0.8
          ? 'พึ่งพาช่องทางเดียวมาก ถ้าช่องทางนี้สะดุด (ฝนตก แอปเพิ่มค่าคอม) ยอดขายจะหายทันที'
          : `กระจายหลายช่องทาง (${channels.length} ช่องทาง) ช่วยลดความเสี่ยง`,
      actions: [
        'แอปเดลิเวอรี่มักหักค่าคอมราว 25–35% ตั้งราคาบนแอปให้ครอบคลุมค่าคอม',
        'ชวนลูกค้าประจำสั่งตรงผ่าน LINE OA เพื่อลดค่าคอมและเก็บฐานลูกค้าเอง',
      ],
    })
  }

  // ---- Supplier concentration ---------------------------------------------------------------
  const supplierTotal = suppliers.reduce((s, c) => s + c.value, 0)
  if (suppliers.length > 0 && supplierTotal > 0 && suppliers[0].value / supplierTotal > 0.5 && supplierTotal > 1000) {
    insights.push({
      tone: 'info',
      principle: 'อำนาจต่อรองของซัพพลายเออร์ (Five Forces)',
      title: `ซื้อจาก ${suppliers[0].name} ${formatPercent(suppliers[0].value / supplierTotal)} ของการซื้อที่ระบุแหล่ง`,
      detail: 'พึ่งพาซัพพลายเออร์รายเดียวมาก ลองเทียบราคากับเจ้าอื่นอย่างน้อย 1–2 ราย หรือต่อรองส่วนลดจากปริมาณที่ซื้อประจำ',
    })
  }

  return { kpis, insights, channels, suppliers }
}
