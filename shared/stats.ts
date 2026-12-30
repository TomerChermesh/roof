// Spending over time and what stands out in it. Pure, so it runs in the Worker and in tests.

import type { Category } from './categories'
import { addMonthsToMonth, daysBetween } from './dates'
import type { Insight, Stats, StatsPoint } from './types'

export interface StatsBill {
  issue_date: string
  category: Category
  provider: string
  amount: number
}

const pct = (now: number, before: number) => Math.round(((now - before) / before) * 100)

export function computeStats(bills: StatsBill[], today: string, extra: { yearSubscriptions: number; firstDate: string | null }): Stats {
  const thisMonth = today.slice(0, 7)
  const from = addMonthsToMonth(thisMonth, -23)
  const yearStart = addMonthsToMonth(thisMonth, -11)

  const months: Stats['months'] = []
  for (let i = 0; i < 24; i++) months.push({ month: addMonthsToMonth(from, i), total: 0, byCategory: {} })
  const series: Partial<Record<Category, StatsPoint[]>> = {}
  for (const b of bills) {
    const m = months.find((x) => x.month === b.issue_date.slice(0, 7))
    if (!m) continue
    m.total += b.amount
    m.byCategory[b.category] = (m.byCategory[b.category] ?? 0) + b.amount
    // Credits lower the month's total but aren't bills of their own
    if (b.amount > 0) (series[b.category] ??= []).push({ date: b.issue_date, amount: b.amount, provider: b.provider })
  }

  const firstMonth = extra.firstDate?.slice(0, 7) ?? null
  // Averages count only months since data begins, so a new household isn't averaged against empty months
  const year = months.filter((m) => m.month >= yearStart)
  const counted = year.filter((m) => !firstMonth || m.month >= firstMonth)
  const monthsCounted = Math.max(1, counted.length)

  const categories: Stats['categories'] = []
  for (const [category, points] of Object.entries(series) as [Category, StatsPoint[]][]) {
    const inYear = points.filter((p) => p.date.slice(0, 7) >= yearStart)
    if (!inYear.length) continue
    const total = inYear.reduce((s, p) => s + p.amount, 0)
    const last = points[points.length - 1]
    categories.push({ category, total, average: Math.round(total / monthsCounted), last: last.amount, count: inYear.length, yoyPct: yearAgoPct(points) })
  }
  categories.sort((a, b) => b.total - a.total)

  return {
    months,
    categories,
    series,
    insights: statsInsights({ months, categories, series, today, yearStart, firstMonth, monthsCounted }),
    yearSubscriptions: extra.yearSubscriptions,
    firstMonth,
  }
}

/** The latest bill against the one closest to a year before it (300–430 days back). */
function yearAgoPct(points: StatsPoint[]): number | null {
  if (points.length < 2) return null
  const last = points[points.length - 1]
  let best: StatsPoint | null = null
  for (const p of points) {
    const d = daysBetween(p.date, last.date)
    if (d < 300 || d > 430) continue
    if (!best || Math.abs(d - 365) < Math.abs(daysBetween(best.date, last.date) - 365)) best = p
  }
  return best ? pct(last.amount, best.amount) : null
}

function statsInsights(x: {
  months: Stats['months']
  categories: Stats['categories']
  series: Stats['series']
  today: string
  yearStart: string
  firstMonth: string | null
  monthsCounted: number
}): Insight[] {
  const out: Insight[] = []
  const year = x.months.filter((m) => m.month >= x.yearStart)
  const prevYear = x.months.filter((m) => m.month < x.yearStart)
  const yearTotal = year.reduce((s, m) => s + m.total, 0)
  if (!yearTotal) return out

  // This year against last year, only with a full year behind it
  const prevTotal = prevYear.reduce((s, m) => s + m.total, 0)
  if (x.firstMonth && x.firstMonth <= prevYear[1].month && prevTotal > 0) {
    const p = pct(yearTotal, prevTotal)
    if (Math.abs(p) >= 3) out.push({ id: 'stats-year', tone: p > 0 ? 'warn' : 'good', key: p > 0 ? 'stats.ins.yearUp' : 'stats.ins.yearDown', values: { pct: Math.abs(p) }, link: '/money/stats' })
  }

  out.push({ id: 'stats-avg', tone: 'info', key: 'stats.ins.monthlyAvg', values: { amount: Math.round(yearTotal / x.monthsCounted) }, link: '/money/stats' })

  // Same season last year, per category
  const yoy = x.categories.filter((c) => c.yoyPct !== null && Math.abs(c.yoyPct) >= 10 && c.last >= 3000)
  yoy.sort((a, b) => Math.abs(b.yoyPct as number) - Math.abs(a.yoyPct as number))
  for (const c of yoy.slice(0, 2)) {
    const p = c.yoyPct as number
    out.push({ id: `stats-yoy-${c.category}`, tone: p > 0 ? 'warn' : 'good', key: p > 0 ? 'stats.ins.yoyUp' : 'stats.ins.yoyDown', values: { category: c.category, pct: Math.abs(p) }, link: `/money/stats?category=${c.category}` })
  }

  // Electricity in summer against the rest of the year
  const elec = (x.series.electricity ?? []).filter((p) => p.date.slice(0, 7) >= x.yearStart)
  const summer = elec.filter((p) => [6, 7, 8, 9, 10].includes(Number(p.date.slice(5, 7))))
  const rest = elec.filter((p) => !summer.includes(p))
  if (summer.length >= 2 && rest.length >= 2) {
    const avg = (ps: StatsPoint[]) => ps.reduce((s, p) => s + p.amount, 0) / ps.length
    const p = pct(avg(summer), avg(rest))
    if (Math.abs(p) >= 15) out.push({ id: 'stats-season', tone: 'info', key: p > 0 ? 'stats.ins.summerUp' : 'stats.ins.winterUp', values: { pct: Math.abs(p > 0 ? p : pct(avg(rest), avg(summer))) }, link: '/money/stats?category=electricity' })
  }

  // The heaviest month, and what made it heavy
  const counted = year.filter((m) => m.total > 0)
  if (counted.length >= 3) {
    const peak = counted.reduce((a, b) => (b.total > a.total ? b : a))
    const top = (Object.entries(peak.byCategory) as [Category, number][]).sort((a, b) => b[1] - a[1])[0]
    out.push({ id: 'stats-peak', tone: 'info', key: 'stats.ins.peak', values: { month: peak.month, amount: peak.total, category: top[0] }, link: '/money/stats' })
  }

  const top = x.categories[0]
  if (top && x.categories.length > 1) out.push({ id: 'stats-top', tone: 'info', key: 'insight.topCategory', values: { category: top.category, pct: Math.round((top.total / yearTotal) * 100) }, link: `/money/stats?category=${top.category}` })

  return out
}
