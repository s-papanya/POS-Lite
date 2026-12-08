import { describe, expect, it } from 'vitest'
import type { CategoryReport } from '../../types/api'
import { summarizeDay } from './daySummary'

const day = (date: string, income: number, expense: number, profit: number) => ({
  date,
  income: income.toFixed(2),
  expense: expense.toFixed(2),
  fixedCost: '0.00',
  salesLinkedCost: '0.00',
  totalCost: expense.toFixed(2),
  profit: profit.toFixed(2),
})
const week = ['01', '02', '03', '04', '05', '06', '07'].map((d) => day(`2026-12-${d}`, 2000, 800, 1200))
const category = (name: string, total: string, kind: 'income' | 'expense' = 'expense') =>
  ({ categoryId: 1, name, recorded: total, fixedCost: '0.00', total, kind, children: [] }) as CategoryReport['categories'][number]

describe('summarizeDay', () => {
  it('says nothing was recorded on an empty day', () => {
    const s = summarizeDay({ days: [...week, day('2026-12-08', 0, 0, 0)], categories: [], label: 'วันนี้' })
    expect(s).toEqual({ hasEntries: false, headline: 'วันนี้ยังไม่มีการบันทึก', lines: [] })
  })

  it('compares with yesterday and the average of the previous days, and names the top cost', () => {
    const s = summarizeDay({
      days: [...week, day('2026-12-08', 3000, 1000, 2000)],
      categories: [category('ขายหน้าร้าน', '3000.00', 'income'), category('วัตถุดิบ', '700.00'), category('แก๊ส', '300.00')],
      label: 'วันนี้',
    })
    expect(s.headline).toBe('วันนี้กำไร 2,000 บาท')
    expect(s.lines).toEqual([
      'กำไรมากกว่าเมื่อวาน 800 บาท',
      'ยอดขายสูงกว่าค่าเฉลี่ยช่วง 7 วันก่อน 50% (เฉลี่ย 2,000 บาท)',
      'ต้นทุนก้อนใหญ่สุด: วัตถุดิบ 700 บาท (70% ของต้นทุน)',
    ])
  })

  it('reports a loss and skips comparisons without enough history', () => {
    const s = summarizeDay({ days: [day('2026-12-08', 500, 900, -400)], categories: [], label: 'วันนี้' })
    expect(s.headline).toBe('วันนี้ขาดทุน 400 บาท')
    expect(s.lines).toEqual([])
  })
})
