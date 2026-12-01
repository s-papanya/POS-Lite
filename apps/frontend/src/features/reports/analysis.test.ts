import { describe, expect, it } from 'vitest'
import type { CategoryReport, DailyReport, Transaction } from '../../types/api'
import { analyze } from './analysis'

// 10 open days of 3,000 sales; ingredients 900/day; rent 10% of sales (300/day, sales-linked);
// wages 500/day (fixed). Totals: income 30,000 · purchases 9,000 · fixed costs 8,000 (3,000 + 5,000).
const day = (date: string) => ({
  date,
  income: '3000.00',
  expense: '900.00',
  fixedCost: '800.00',
  salesLinkedCost: '300.00',
  totalCost: '1700.00',
  profit: '1300.00',
})
const days = Array.from({ length: 10 }, (_, i) => day(`2026-11-${String(i + 2).padStart(2, '0')}`))
const daily: DailyReport = {
  from: '2026-11-02',
  to: '2026-11-11',
  storeId: null,
  days,
  total: {
    income: '30000.00',
    expense: '9000.00',
    fixedCost: '8000.00',
    salesLinkedCost: '3000.00',
    totalCost: '17000.00',
    profit: '13000.00',
  },
}
const cat = (categoryId: number, name: string, total: string) => ({
  categoryId,
  name,
  kind: 'expense' as const,
  recorded: total,
  fixedCost: '0.00',
  total,
  children: [],
})
const expenses: CategoryReport['categories'] = [cat(3, 'วัตถุดิบ', '9000.00'), cat(4, 'ค่าแรง', '5000.00'), cat(5, 'ค่าเช่า', '3000.00')]

const kpi = (label: string, transactions: Transaction[] = []) =>
  analyze({ daily, expenses, transactions }).kpis.find((k) => k.label === label)!

describe('analyze', () => {
  it('computes net margin and average sales per open day', () => {
    expect(kpi('อัตรากำไรสุทธิ').value).toBe('43.3%')
    expect(kpi('ยอดขายเฉลี่ย/วัน').value).toBe('3,000')
  })

  it('treats %-of-sales costs as variable when finding break-even', () => {
    // Contribution margin = (30,000 − 9,000 − 3,000) / 30,000 = 60%; fixed = 5,000 →
    // break-even 8,333 over 10 open days ≈ 833 per day.
    expect(kpi('จุดคุ้มทุน/วัน')).toMatchObject({ value: '833', tone: 'good' })
  })

  it('average bill uses only sales entries that have a bill count', () => {
    const sale = (amount: string, customerCount: number | null) =>
      ({ kind: 'income', amount, customerCount, channel: null, supplier: null }) as Transaction
    expect(kpi('ยอดเฉลี่ยต่อบิล', [sale('1000', 10), sale('500', 5), sale('9999', null)]).value).toBe('100')
    expect(kpi('ยอดเฉลี่ยต่อบิล').value).toBe('—')
  })

  it('rates ingredient cost against the usual 25–35% range', () => {
    const insight = analyze({ daily, expenses, transactions: [] }).insights.find((i) => i.title.startsWith('ต้นทุนวัตถุดิบ'))!
    expect(insight).toMatchObject({ title: 'ต้นทุนวัตถุดิบ 30.0% ของยอดขาย', tone: 'good' })
  })

  it('does not include a month-over-month trend item (shown elsewhere on the page)', () => {
    const titles = analyze({ daily, expenses, transactions: [] }).insights.map((i) => i.principle)
    expect(titles.some((t) => t.includes('แนวโน้ม'))).toBe(false)
  })
})
