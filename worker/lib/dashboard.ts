// The dashboard summary and the insights shown on it.

import type { Category } from '../../shared/categories'
import { activeInMonth, addDays, addMonthsToMonth, daysBetween, monthsBetween, todayIn } from '../../shared/dates'
import type { Dashboard, DueItem, Insight, Stats } from '../../shared/types'
import type { Env } from '../env'
import { FIXED_WITH_AVG, MONTHS_PER, toEvent, toFixed, toIncome, toTask } from './mappers'

/* eslint-disable @typescript-eslint/no-explicit-any */

function dueStatus(today: string, due: string): DueItem['status'] {
  if (due < today) return 'overdue'
  if (due === today) return 'today'
  return daysBetween(today, due) <= 3 ? 'soon' : 'later'
}

export function monthlyIncome(incomes: ReturnType<typeof toIncome>[], month: string): number {
  return incomes.reduce((sum, i) => {
    if (i.frequency === 'once') return i.startMonth === month ? sum + i.amount : sum
    return activeInMonth(month, i.startMonth, i.endMonth) ? sum + i.amount : sum
  }, 0)
}

export async function buildDashboard(env: Env, householdId: string, userId: string): Promise<Dashboard> {
  const h = await env.DB.prepare('SELECT timezone FROM households WHERE id = ?').bind(householdId).first<{ timezone: string }>()
  const tz = h?.timezone ?? 'Asia/Jerusalem'
  const today = todayIn(tz)
  const month = today.slice(0, 7)
  const in14 = addDays(today, 14)
  const db = env.DB

  const [openBills, monthBills, fixedRows, incomeRows, reminderRows, taskRows, doneWeek, eventRows, members, recentBills] = await db.batch([
    db.prepare(`SELECT * FROM bills WHERE household_id = ? AND status IN ('open','autopay') ORDER BY COALESCE(due_date, issue_date)`).bind(householdId),
    db.prepare(`SELECT COALESCE(SUM(amount),0) AS total FROM bills WHERE household_id = ? AND currency = 'ILS' AND substr(issue_date,1,7) = ?`).bind(householdId, month),
    db.prepare(FIXED_WITH_AVG + ' AND f.active = 1').bind(householdId),
    db.prepare('SELECT * FROM incomes WHERE household_id = ?').bind(householdId),
    db.prepare('SELECT * FROM reminders WHERE household_id = ? AND active = 1 AND next_due <= ? ORDER BY next_due').bind(householdId, in14),
    db.prepare('SELECT * FROM tasks WHERE household_id = ? AND done = 0 ORDER BY COALESCE(due_date, "9999"), created_at').bind(householdId),
    db.prepare(`SELECT COUNT(*) AS n FROM tasks WHERE household_id = ? AND done = 1 AND done_at >= ?`).bind(householdId, addDays(today, -7)),
    db.prepare('SELECT * FROM events WHERE household_id = ? AND ends_at >= ? AND starts_at <= ? ORDER BY starts_at LIMIT 8').bind(householdId, today, addDays(today, 7) + 'T23:59'),
    db.prepare('SELECT m.user_id, u.name FROM members m JOIN users u ON u.id = m.user_id WHERE m.household_id = ?').bind(householdId),
    db.prepare(`SELECT category, provider, fixed_expense_id, amount, issue_date FROM bills WHERE household_id = ? AND currency = 'ILS' AND issue_date >= ? ORDER BY issue_date DESC`).bind(householdId, addDays(today, -400)),
  ])

  const open = openBills.results as any[]
  const fixed = (fixedRows.results as any[]).map(toFixed).filter((f) => activeInMonth(month, f.startMonth, f.endMonth))
  const incomes = (incomeRows.results as any[]).map(toIncome)
  const tasks = (taskRows.results as any[]).map(toTask)

  const openOnly = open.filter((b) => b.status === 'open' && b.currency === 'ILS')
  const overdue = openOnly.filter((b) => b.due_date && b.due_date < today)
  const monthExpected = fixed.reduce((s, f) => s + f.monthlyAmount, 0)
  const monthSpent = (monthBills.results[0] as any).total as number
  const monthIncome = monthlyIncome(incomes, month)
  const monthBalance = monthIncome - Math.max(monthExpected, monthSpent)

  const due: DueItem[] = []
  for (const b of open) {
    const d = b.due_date ?? null
    if (!d || d > in14) continue
    if (b.status === 'autopay' && d < today) continue
    due.push({ kind: 'bill', id: b.id, title: b.provider, category: b.category, amount: b.amount, dueDate: d, status: dueStatus(today, d) })
  }
  for (const r of reminderRows.results as any[]) {
    due.push({ kind: 'reminder', id: r.id, title: r.title, category: r.kind === 'rent' ? 'rent' : null, amount: r.amount, dueDate: r.next_due, status: dueStatus(today, r.next_due) })
  }
  due.sort((a, b) => a.dueDate.localeCompare(b.dueDate))

  const todayTasks = tasks.filter((t) => t.dueDate && t.dueDate <= today)
  const insights = buildInsights({
    today, month, open: openOnly, overdue, fixed, incomes, tasks, monthBalance, monthIncome,
    recent: recentBills.results as any[], members: members.results as any[], userId,
  })

  return {
    month,
    money: {
      openTotal: openOnly.reduce((s, b) => s + b.amount, 0),
      openCount: openOnly.length,
      overdueCount: overdue.length,
      monthSpent,
      monthExpected,
      monthIncome,
      monthBalance,
    },
    due: due.slice(0, 8),
    tasks: {
      today: (todayTasks.length ? todayTasks : tasks).slice(0, 5),
      overdueCount: tasks.filter((t) => t.dueDate && t.dueDate < today).length,
      openCount: tasks.length,
      doneThisWeek: (doneWeek.results[0] as any).n,
    },
    events: (eventRows.results as any[]).map(toEvent).slice(0, 5),
    insights,
    allClear: overdue.length === 0 && due.filter((d) => d.status !== 'later').length === 0 && todayTasks.length === 0,
  }
}

interface InsightInput {
  today: string
  month: string
  open: any[]
  overdue: any[]
  fixed: ReturnType<typeof toFixed>[]
  incomes: ReturnType<typeof toIncome>[]
  tasks: ReturnType<typeof toTask>[]
  monthBalance: number
  monthIncome: number
  recent: { category: Category; provider: string; fixed_expense_id: string | null; amount: number; issue_date: string }[]
  members: { user_id: string; name: string }[]
  userId: string
}

const ORDER: Record<Insight['tone'], number> = { alert: 0, warn: 1, good: 2, info: 3 }

export function buildInsights(x: InsightInput): Insight[] {
  const out: Insight[] = []

  if (x.overdue.length) {
    out.push({ id: 'overdue', tone: 'alert', key: 'insight.overdue', values: { count: x.overdue.length, amount: x.overdue.reduce((s, b) => s + b.amount, 0) }, link: '/money/bills?filter=open' })
  }

  // Each bill series against its own recent average
  const series = new Map<string, typeof x.recent>()
  for (const b of x.recent) {
    const key = b.fixed_expense_id ?? `${b.category}:${b.provider}`
    series.set(key, [...(series.get(key) ?? []), b])
  }
  const moves: { category: Category; pct: number; diff: number }[] = []
  for (const bills of series.values()) {
    if (bills.length < 3) continue
    const [last, ...prev] = bills
    if (daysBetween(last.issue_date, x.today) > 45) continue
    const base = prev.slice(0, 3)
    const avg = base.reduce((s, b) => s + b.amount, 0) / base.length
    const diff = last.amount - avg
    const pct = Math.round((diff / avg) * 100)
    if (Math.abs(pct) >= 15 && Math.abs(diff) >= 2000) moves.push({ category: last.category, pct, diff })
  }
  moves.sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
  for (const m of moves.slice(0, 2)) {
    out.push({
      id: `move-${m.category}`,
      tone: m.pct > 0 ? 'warn' : 'good',
      key: m.pct > 0 ? 'insight.categoryUp' : 'insight.categoryDown',
      values: { category: m.category, pct: Math.abs(m.pct) },
      link: `/money/stats?category=${m.category}`,
    })
  }

  // A bill that arrives by email every cycle but hasn't this time
  for (const f of x.fixed) {
    if (!f.fromEmail || !f.lastBillDate) continue
    const expectedBy = addDays(f.lastBillDate, MONTHS_PER[f.frequency] * 31 + 10)
    if (expectedBy < x.today && daysBetween(expectedBy, x.today) < 60) {
      out.push({ id: `missing-${f.id}`, tone: 'warn', key: 'insight.billMissing', values: { name: f.name }, link: '/money/fixed' })
    }
  }

  if (x.monthIncome > 0) {
    out.push(
      x.monthBalance < 0
        ? { id: 'balance', tone: 'alert', key: 'insight.negativeMonth', values: { amount: -x.monthBalance }, link: '/money/stats' }
        : { id: 'balance', tone: 'good', key: 'insight.positiveMonth', values: { amount: x.monthBalance }, link: '/money/stats' },
    )
  }

  for (const i of x.incomes) {
    if (i.frequency !== 'monthly' || !i.endMonth) continue
    const left = monthsBetween(x.month, i.endMonth)
    if (left >= 0 && left <= 2) out.push({ id: `income-${i.id}`, tone: 'info', key: 'insight.incomeEnding', values: { name: i.name, month: i.endMonth }, link: '/money/income' })
  }

  const subsMonthly = x.fixed.filter((f) => f.category === 'cloud').reduce((s, f) => s + f.monthlyAmount, 0)
  if (subsMonthly > 0) out.push({ id: 'subs', tone: 'info', key: 'insight.subscriptionsYear', values: { amount: subsMonthly * 12 }, link: '/money/fixed' })

  // Who carries the open tasks
  const counts = new Map<string, number>()
  for (const t of x.tasks) if (t.assigneeId) counts.set(t.assigneeId, (counts.get(t.assigneeId) ?? 0) + 1)
  if (x.members.length > 1) {
    const sorted = [...x.members].map((m) => ({ ...m, n: counts.get(m.user_id) ?? 0 })).sort((a, b) => b.n - a.n)
    if (sorted[0].n >= 4 && sorted[0].n >= 2 * Math.max(1, sorted[sorted.length - 1].n)) {
      out.push({ id: 'tasks', tone: 'info', key: 'insight.taskBalance', values: { name: sorted[0].name.split(' ')[0], count: sorted[0].n }, link: '/tasks' })
    }
  }

  // The year's largest category
  const yearStart = addMonthsToMonth(x.month, -11)
  const byCat = new Map<Category, number>()
  let yearTotal = 0
  for (const b of x.recent) {
    if (b.issue_date.slice(0, 7) < yearStart) continue
    byCat.set(b.category, (byCat.get(b.category) ?? 0) + b.amount)
    yearTotal += b.amount
  }
  const top = [...byCat.entries()].sort((a, b) => b[1] - a[1])[0]
  if (top && yearTotal > 0 && byCat.size > 1) {
    out.push({ id: 'top', tone: 'info', key: 'insight.topCategory', values: { category: top[0], pct: Math.round((top[1] / yearTotal) * 100) }, link: '/money/stats' })
  }

  if (!out.some((i) => i.tone === 'alert' || i.tone === 'warn') && x.open.length === 0) {
    out.unshift({ id: 'clear', tone: 'good', key: 'insight.allPaid', values: {}, link: '/money/bills' })
  }

  return out.sort((a, b) => ORDER[a.tone] - ORDER[b.tone]).slice(0, 5)
}

export async function buildStats(env: Env, householdId: string): Promise<Stats> {
  const h = await env.DB.prepare('SELECT timezone FROM households WHERE id = ?').bind(householdId).first<{ timezone: string }>()
  const month = todayIn(h?.timezone ?? 'Asia/Jerusalem').slice(0, 7)
  const from = addMonthsToMonth(month, -11)
  const [rows, fixedRows] = await env.DB.batch([
    env.DB.prepare(
      `SELECT substr(issue_date,1,7) AS month, category, SUM(amount) AS total FROM bills
       WHERE household_id = ? AND currency = 'ILS' AND substr(issue_date,1,7) >= ? GROUP BY 1, 2`,
    ).bind(householdId, from),
    env.DB.prepare(FIXED_WITH_AVG + ' AND f.active = 1').bind(householdId),
  ])
  const months: Stats['months'] = []
  for (let i = 0; i < 12; i++) months.push({ month: addMonthsToMonth(from, i), total: 0, byCategory: {} })
  const catTotals = new Map<Category, { total: number; last: number; lastMonth: string }>()
  for (const r of rows.results as { month: string; category: Category; total: number }[]) {
    const m = months.find((x) => x.month === r.month)
    if (!m) continue
    m.total += r.total
    m.byCategory[r.category] = (m.byCategory[r.category] ?? 0) + r.total
    const c = catTotals.get(r.category) ?? { total: 0, last: 0, lastMonth: '' }
    c.total += r.total
    if (r.month >= c.lastMonth) {
      c.last = r.total
      c.lastMonth = r.month
    }
    catTotals.set(r.category, c)
  }
  const activeMonths = Math.max(1, months.filter((m) => m.total > 0).length)
  const fixed = (fixedRows.results as any[]).map(toFixed)
  return {
    months,
    categories: [...catTotals.entries()]
      .map(([category, c]) => ({ category, total: c.total, average: Math.round(c.total / activeMonths), last: c.last }))
      .sort((a, b) => b.total - a.total),
    yearSubscriptions: fixed.filter((f) => f.category === 'cloud').reduce((s, f) => s + f.monthlyAmount * 12, 0),
  }
}
