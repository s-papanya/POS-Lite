import { describe, expect, it } from 'vitest'
import { previousPeriod } from './period'

describe('previousPeriod', () => {
  it('uses the whole previous month for a finished month', () => {
    expect(previousPeriod('2026-11', '2026-12-15')).toEqual({ from: '2026-10-01', to: '2026-10-31' })
  })

  it('uses the same days of the previous month for the current month', () => {
    expect(previousPeriod('2026-12', '2026-12-10')).toEqual({ from: '2026-11-01', to: '2026-11-10' })
  })

  it('stops at the end of a shorter previous month', () => {
    // 31 March compared with February: there is no 31 February.
    expect(previousPeriod('2026-03', '2026-03-31')).toEqual({ from: '2026-02-01', to: '2026-02-28' })
  })

  it('crosses the year boundary', () => {
    expect(previousPeriod('2027-01', '2027-01-05')).toEqual({ from: '2026-12-01', to: '2026-12-05' })
  })
})
