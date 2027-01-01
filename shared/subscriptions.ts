// Subscriptions: recurring charges found in the household's bills, with their price history.
//
// A subscription is a series of charges from one provider, in one currency, at a steady rhythm
// (monthly, every two months or yearly). Charges of similar amounts are grouped first; groups from
// the same provider that follow one another at the same rhythm are one subscription whose price changed.

import type { Category } from './categories'
import { addDays, daysBetween } from './dates'

/** Categories whose recurring charges count as subscriptions (utilities, rent and tax don't). */
export const SUB_CATEGORIES: Category[] = ['cloud', 'internet', 'phone', 'insurance', 'other']

export type Cadence = 'monthly' | 'bimonthly' | 'yearly'
export const CADENCE_DAYS: Record<Cadence, number> = { monthly: 30, bimonthly: 61, yearly: 365 }
const PER_MONTH: Record<Cadence, number> = { monthly: 1, bimonthly: 0.5, yearly: 1 / 12 }

export interface Charge {
  provider: string
  category: Category
  amount: number // agorot (or cents)
  currency: string
  date: string // YYYY-MM-DD
}

export interface PriceStep {
  from: string
  amount: number
}

export interface Subscription {
  key: string
  provider: string
  category: Category
  currency: string
  cadence: Cadence
  amount: number
  monthly: number
  first: string
  last: string
  next: string
  charges: number
  total12: number
  steps: PriceStep[]
  active: boolean
  /** Price now vs the price a year ago (or the first price, if younger), when it went up by 10% or more */
  priceUp: { from: number; to: number; since: string; pct: number } | null
  /** Paid for a year or more: worth asking whether it's still used */
  longRunning: boolean
  isNew: boolean
  renewsSoon: boolean
}

const similar = (a: number, b: number) => Math.abs(a - b) <= 0.2 * Math.max(Math.abs(a), Math.abs(b))

function cadenceOf(dates: string[]): Cadence | null {
  if (dates.length < 2) return null
  // The average gap, so an extra charge (a receipt next to its invoice) doesn't turn a yearly plan monthly
  const g = daysBetween(dates[0], dates[dates.length - 1]) / (dates.length - 1)
  if (g >= 20 && g <= 45) return 'monthly'
  if (g >= 50 && g <= 80) return 'bimonthly'
  if (g >= 150 && g <= 430) return 'yearly'
  return null
}

interface Group {
  provider: string
  category: Category
  currency: string
  items: Charge[]
  cadence: Cadence | null
}

export function findSubscriptions(all: Charge[], today: string): Subscription[] {
  const charges = all.filter((c) => c.amount > 0 && SUB_CATEGORIES.includes(c.category)).sort((a, b) => a.date.localeCompare(b.date))

  // 1. Group charges of similar amounts from the same provider and currency
  const groups: Group[] = []
  // A charge joins a group only at the group's rhythm, so the same price a year later starts a new group
  const fits = (g: Group, c: Charge) => {
    const last = g.items[g.items.length - 1]
    const gap = daysBetween(last.date, c.date)
    const rhythm = g.items.length >= 2 ? daysBetween(g.items[0].date, last.date) / (g.items.length - 1) : 430
    return gap >= 18 && gap <= Math.max(45, rhythm * 1.6)
  }
  for (const c of charges) {
    const g = groups.find((x) => x.provider === c.provider && x.currency === c.currency && similar(x.items[x.items.length - 1].amount, c.amount) && fits(x, c))
    if (g) g.items.push(c)
    else groups.push({ provider: c.provider, category: c.category, currency: c.currency, items: [c], cadence: null })
  }
  for (const g of groups) g.cadence = cadenceOf(g.items.map((i) => i.date))
  const steady = groups.filter((g) => g.cadence)

  // 2. Chain groups that follow one another at the same rhythm: one subscription whose price changed
  const chains: Group[][] = []
  for (const g of steady.sort((a, b) => a.items[0].date.localeCompare(b.items[0].date))) {
    const span = CADENCE_DAYS[g.cadence as Cadence]
    const chain = chains.find((ch) => {
      const prev = ch[ch.length - 1]
      const gap = daysBetween(prev.items[prev.items.length - 1].date, g.items[0].date)
      return prev.provider === g.provider && prev.currency === g.currency && prev.cadence === g.cadence && gap > 0 && gap <= span * 1.6
    })
    if (chain) chain.push(g)
    else chains.push([g])
  }

  // 3. Describe each chain
  return chains.map((ch): Subscription => {
    const cadence = ch[0].cadence as Cadence
    const span = CADENCE_DAYS[cadence]
    const items = ch.flatMap((g) => g.items)
    const lastGroup = ch[ch.length - 1]
    const last = items[items.length - 1]
    const amount = last.amount
    const steps: PriceStep[] = ch.map((g) => ({ from: g.items[0].date, amount: g.items[0].amount }))
    // Small wobbles inside a group (a partial month) aren't price changes, but a lasting new price inside one is
    if (lastGroup.items.length >= 2 && lastGroup.items[0].amount !== amount) steps.push({ from: lastGroup.items.find((i) => i.amount === amount)?.date ?? last.date, amount })
    const yearAgo = addDays(today, -365)
    const before = [...items].reverse().find((i) => i.date <= yearAgo) ?? items[0]
    const pct = before.amount > 0 ? Math.round(((amount - before.amount) / before.amount) * 100) : 0
    const since = [...steps].reverse().find((s) => s.amount === amount)?.from ?? last.date
    const next = addDays(last.date, span)
    const active = daysBetween(last.date, today) <= span * 1.5 + 15
    return {
      key: `${ch[0].provider}|${ch[0].currency}|${cadence}`,
      provider: ch[0].provider,
      category: ch[0].category,
      currency: ch[0].currency,
      cadence,
      amount,
      monthly: Math.round(amount * PER_MONTH[cadence]),
      first: items[0].date,
      last: last.date,
      next,
      charges: items.length,
      total12: items.filter((i) => i.date > yearAgo).reduce((s, i) => s + i.amount, 0),
      steps,
      active,
      priceUp: active && pct >= 10 ? { from: before.amount, to: amount, since, pct } : null,
      longRunning: active && daysBetween(items[0].date, today) >= 365,
      isNew: active && daysBetween(items[0].date, today) <= 75,
      renewsSoon: active && cadence === 'yearly' && daysBetween(today, next) >= 0 && daysBetween(today, next) <= 45,
    }
  }).sort((a, b) => Number(b.active) - Number(a.active) || b.monthly - a.monthly)
}
