import { describe, expect, it } from 'vitest'
import { computeStats, type StatsBill } from './stats'

const bill = (issue_date: string, category: StatsBill['category'], amount: number): StatsBill => ({ issue_date, category, amount, provider: 'x' })

describe('computeStats', () => {
  const bills: StatsBill[] = []
  // Two years of electricity every two months, summer higher; committee monthly
  for (let i = 0; i < 24; i++) {
    const month = new Date(Date.UTC(2025, 0 + i, 15)).toISOString().slice(0, 10)
    const m = Number(month.slice(5, 7))
    if (i % 2 === 0) bills.push(bill(month, 'electricity', ([7, 9].includes(m) ? 60000 : 40000) + (i >= 12 ? 5000 : 0)))
    bills.push(bill(month, 'committee', 48700))
  }
  const s = computeStats(bills, '2026-12-30', { yearSubscriptions: 0, firstDate: '2025-01-15' })

  it('keeps 24 months and sums them by category', () => {
    expect(s.months).toHaveLength(24)
    expect(s.months[0].month).toBe('2025-01')
    expect(s.months[23].byCategory.committee).toBe(48700)
  })
  it('compares the latest bill with a year before', () => {
    const elec = s.categories.find((c) => c.category === 'electricity')
    expect(elec?.yoyPct).toBe(13)
  })
  it('finds year-on-year growth, the season, the monthly average', () => {
    const keys = s.insights.map((i) => i.key)
    expect(keys).toContain('stats.ins.yearUp')
    expect(keys).toContain('stats.ins.monthlyAvg')
    expect(keys).toContain('stats.ins.summerUp')
  })
  it('says nothing about last year without a year of history', () => {
    const fresh = computeStats(bills.filter((b) => b.issue_date >= '2026-06'), '2026-12-30', { yearSubscriptions: 0, firstDate: '2026-06-15' })
    expect(fresh.insights.map((i) => i.key)).not.toContain('stats.ins.yearUp')
    expect(fresh.categories.find((c) => c.category === 'committee')?.average).toBe(48700)
  })
})
