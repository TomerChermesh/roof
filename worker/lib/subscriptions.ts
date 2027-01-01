// Subscriptions for a household: series found in bills, plus hand-entered fixed expenses with no bills.

import { daysBetween, todayIn } from '../../shared/dates'
import { findSubscriptions, SUB_CATEGORIES, type Charge } from '../../shared/subscriptions'
import type { SubscriptionRow } from '../../shared/types'
import type { Env } from '../env'

const PER_MONTH = { monthly: 1, bimonthly: 0.5, yearly: 1 / 12 } as const
// "Still using it?" is asked only of things people forget they pay for, not of internet, phones or insurance
const ASK: SubscriptionRow['category'][] = ['cloud', 'other']
const norm = (s: string) => s.trim().toLowerCase()

export async function buildSubscriptions(env: Env, householdId: string): Promise<SubscriptionRow[]> {
  const db = env.DB
  const marks = SUB_CATEGORIES.map(() => '?').join(',')
  const [h, bills, fixed, reviews] = await db.batch([
    db.prepare('SELECT timezone FROM households WHERE id = ?').bind(householdId),
    db.prepare(`SELECT provider, category, amount, currency, issue_date AS date FROM bills WHERE household_id = ? AND category IN (${marks}) AND issue_date >= date('now', '-27 months') ORDER BY issue_date`).bind(householdId, ...SUB_CATEGORIES),
    db.prepare(`SELECT id, name, provider, category, amount, frequency, start_month, end_month FROM fixed_expenses WHERE household_id = ? AND active = 1 AND category IN (${marks})`).bind(householdId, ...SUB_CATEGORIES),
    db.prepare('SELECT sub_key, kept_at FROM subscription_reviews WHERE household_id = ?').bind(householdId),
  ])
  const today = todayIn(((h.results[0] as { timezone?: string } | undefined)?.timezone) ?? 'Asia/Jerusalem')
  const kept = new Map((reviews.results as { sub_key: string; kept_at: string }[]).map((r) => [r.sub_key, r.kept_at.slice(0, 10)]))

  const found = findSubscriptions(bills.results as unknown as Charge[], today)
  const rows: SubscriptionRow[] = found.map((s) => {
    const keptAt = kept.get(s.key)
    return {
      key: s.key, provider: s.provider, category: s.category, currency: s.currency, cadence: s.cadence, amount: s.amount, monthly: s.monthly,
      first: s.first, last: s.last, next: s.next, total12: s.total12, steps: s.steps, active: s.active, priceUp: s.priceUp,
      askStillUsing: ASK.includes(s.category) && s.longRunning && !(keptAt && daysBetween(keptAt, today) < 365),
      isNew: s.isNew, renewsSoon: s.renewsSoon, manual: false,
    }
  })

  // Subscriptions paid by card with no email: the fixed expenses nobody's bills cover
  const seen = new Set(found.filter((s) => s.active).map((s) => norm(s.provider)))
  for (const f of fixed.results as { id: string; name: string; provider: string | null; category: SubscriptionRow['category']; amount: number; frequency: 'monthly' | 'bimonthly' | 'yearly'; start_month: string; end_month: string | null }[]) {
    if (f.end_month && f.end_month < today.slice(0, 7)) continue
    if (seen.has(norm(f.provider ?? f.name)) || seen.has(norm(f.name))) continue
    const key = `fixed:${f.id}`
    const first = `${f.start_month}-01`
    const keptAt = kept.get(key)
    rows.push({
      key, provider: f.name, category: f.category, currency: 'ILS', cadence: f.frequency, amount: f.amount, monthly: Math.round(f.amount * PER_MONTH[f.frequency]),
      first, last: today, next: today, total12: Math.round(f.amount * PER_MONTH[f.frequency] * 12), steps: [{ from: first, amount: f.amount }], active: true, priceUp: null,
      askStillUsing: ASK.includes(f.category) && daysBetween(first, today) >= 365 && !(keptAt && daysBetween(keptAt, today) < 365),
      isNew: daysBetween(first, today) <= 75, renewsSoon: false, manual: true,
    })
  }
  return rows.sort((a, b) => Number(b.active) - Number(a.active) || b.monthly - a.monthly)
}
