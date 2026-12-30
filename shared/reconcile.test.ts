import { describe, expect, it } from 'vitest'
import { pairReceipts, type ReconcileBill } from './reconcile'

let n = 0
const b = (issue_date: string, amount: number, status: string, category = 'electricity', period_start: string | null = null): ReconcileBill => ({ id: `b${++n}`, category, amount, status, issue_date, period_start })

describe('pairReceipts', () => {
  it('settles a bill with the later receipt of the same amount', () => {
    const bill = b('2026-05-27', 62545, 'open', 'electricity', '2026-03-20')
    const receipt = b('2026-06-24', 62545, 'paid')
    expect(pairReceipts([receipt, bill])).toEqual([{ keep: bill.id, drop: receipt.id, paidAt: '2026-06-24' }])
  })
  it('pairs a late arnona payment and two bills paid on the same day', () => {
    const a = b('2026-09-03', 131500, 'open', 'arnona')
    const c = b('2026-10-28', 132700, 'open', 'arnona')
    const r1 = b('2026-12-21', 131500, 'paid', 'arnona')
    const r2 = b('2026-12-21', 132700, 'paid', 'arnona')
    expect(pairReceipts([a, c, r1, r2]).map((p) => p.drop).sort()).toEqual([r1.id, r2.id].sort())
  })
  it('leaves monthly charges alone and needs the receipt to come after the bill', () => {
    expect(pairReceipts([b('2026-01-18', 5012, 'paid', 'phone'), b('2026-02-16', 5012, 'paid', 'phone')])).toEqual([])
    expect(pairReceipts([b('2026-06-24', 62545, 'paid'), b('2026-07-30', 62545, 'open')])).toEqual([])
    expect(pairReceipts([b('2026-01-01', 62545, 'open'), b('2026-06-01', 62545, 'paid')])).toEqual([])
  })
  it('one receipt settles one bill', () => {
    const r = b('2026-04-28', 129950, 'paid', 'arnona')
    expect(pairReceipts([b('2026-04-26', 129950, 'paid', 'arnona'), r, b('2026-03-01', 129950, 'open', 'arnona')])).toHaveLength(1)
  })
})
