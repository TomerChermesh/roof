import { describe, expect, it } from 'vitest'
import { findSubscriptions, type Charge } from './subscriptions'

const monthly = (provider: string, amount: number, from: string, months: number, category: Charge['category'] = 'cloud', currency = 'ILS'): Charge[] =>
  Array.from({ length: months }, (_, i) => {
    const d = new Date(`${from}T12:00:00Z`)
    d.setUTCMonth(d.getUTCMonth() + i)
    return { provider, category, amount, currency, date: d.toISOString().slice(0, 10) }
  })

const today = '2027-01-02'

describe('findSubscriptions', () => {
  it('finds a steady monthly plan that has been paid for over a year', () => {
    const [s] = findSubscriptions(monthly('Apple', 1190, '2025-01-14', 24), today)
    expect(s).toMatchObject({ provider: 'Apple', cadence: 'monthly', amount: 1190, monthly: 1190, active: true, longRunning: true, priceUp: null, total12: 1190 * 12 })
  })

  it('chains price changes into one subscription and flags the rise', () => {
    const charges = [...monthly('פרטנר', 5012, '2025-09-16', 11, 'internet'), ...monthly('פרטנר', 11000, '2026-08-16', 5, 'internet')]
    const subs = findSubscriptions(charges, today)
    expect(subs).toHaveLength(1)
    expect(subs[0].steps.map((x) => x.amount)).toEqual([5012, 11000])
    expect(subs[0].priceUp).toMatchObject({ from: 5012, to: 11000, since: '2026-08-16', pct: 119 })
  })

  it('reads a yearly plan even with an extra charge next to its renewal', () => {
    const charges: Charge[] = [
      { provider: 'Apple', category: 'cloud', amount: 6990, currency: 'ILS', date: '2025-04-20' },
      { provider: 'Apple', category: 'cloud', amount: 6590, currency: 'ILS', date: '2026-04-20' },
      { provider: 'Apple', category: 'cloud', amount: 6590, currency: 'ILS', date: '2026-05-20' },
    ]
    const [s] = findSubscriptions(charges, '2026-06-01')
    expect(s.cadence).toBe('yearly')
    expect(s.priceUp).toBeNull()
  })

  it('leaves one-off charges and utilities out', () => {
    const charges: Charge[] = [
      { provider: 'Anthropic', category: 'other', amount: 5900, currency: 'ILS', date: '2026-12-15' },
      ...monthly('חברת החשמל', 40000, '2025-01-01', 12, 'electricity'),
    ]
    expect(findSubscriptions(charges, today)).toEqual([])
  })

  it('marks a plan that stopped charging as inactive, and a young one as new', () => {
    const subs = findSubscriptions([...monthly('Netflix', 4990, '2025-01-05', 6), ...monthly('Heroku', 700, '2026-11-01', 2, 'other', 'USD')], today)
    expect(subs.find((s) => s.provider === 'Netflix')?.active).toBe(false)
    expect(subs.find((s) => s.provider === 'Heroku')).toMatchObject({ active: true, isNew: true, currency: 'USD' })
  })
})
