// The weekly summary: what's ahead until Saturday, and what happened last week (Sunday to Saturday).

import { addDays, daysBetween, todayIn } from '../../shared/dates'
import type { WeeklyItem, WeeklySummary } from '../../shared/types'
import type { Env } from '../env'
import { buildSubscriptions } from './subscriptions'

/* eslint-disable @typescript-eslint/no-explicit-any */

export function weekOf(today: string): { start: string; end: string } {
  const dow = new Date(`${today}T12:00:00Z`).getUTCDay() // 0 = Sunday
  const start = addDays(today, -dow)
  return { start, end: addDays(start, 6) }
}

export async function buildWeekly(env: Env, householdId: string): Promise<WeeklySummary> {
  const db = env.DB
  const h = await db.prepare('SELECT timezone FROM households WHERE id = ?').bind(householdId).first<{ timezone: string }>()
  const today = todayIn(h?.timezone ?? 'Asia/Jerusalem')
  const { start, end } = weekOf(today)
  const lastStart = addDays(start, -7)

  const [bills, overdue, tasks, events, shopping, paid, fresh, done] = await db.batch([
    db.prepare(`SELECT id, provider, amount, currency, due_date FROM bills WHERE household_id = ? AND status = 'open' AND amount > 0 AND due_date BETWEEN ? AND ? ORDER BY due_date`).bind(householdId, today, end),
    db.prepare(`SELECT COUNT(*) AS n FROM bills WHERE household_id = ? AND status = 'open' AND amount > 0 AND due_date < ?`).bind(householdId, today),
    db.prepare(`SELECT id, title, due_date, kind, remind_days FROM tasks WHERE household_id = ? AND done = 0 AND due_date IS NOT NULL AND (due_date <= ? OR (kind = 'renewal' AND date(due_date, '-' || COALESCE(remind_days, 30) || ' days') <= ?)) ORDER BY due_date`).bind(householdId, end, end),
    db.prepare(`SELECT id, title, starts_at, all_day, busy_only FROM events WHERE household_id = ? AND starts_at >= ? AND starts_at <= ? ORDER BY starts_at`).bind(householdId, today, `${end}T23:59:59`),
    db.prepare('SELECT COUNT(*) AS n FROM shopping_items WHERE household_id = ? AND checked = 0').bind(householdId),
    db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN currency = 'ILS' THEN amount ELSE 0 END), 0) AS total FROM bills WHERE household_id = ? AND amount > 0 AND paid_at >= ? AND paid_at < ?`).bind(householdId, lastStart, start),
    db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN currency = 'ILS' THEN amount ELSE 0 END), 0) AS total FROM bills WHERE household_id = ? AND amount > 0 AND created_at >= ? AND created_at < ?`).bind(householdId, lastStart, start),
    db.prepare(`SELECT t.done_by AS user_id, u.name, COUNT(*) AS n FROM tasks t LEFT JOIN users u ON u.id = t.done_by WHERE t.household_id = ? AND t.done = 1 AND t.done_at >= ? AND t.done_at < ? GROUP BY t.done_by ORDER BY n DESC`).bind(householdId, lastStart, start),
  ])

  const billRows = bills.results as any[]
  const taskRows = tasks.results as any[]
  const eventRows = events.results as any[]
  const items: WeeklyItem[] = [
    ...billRows.map((b): WeeklyItem => ({ kind: 'bill', id: b.id, title: b.provider, date: b.due_date, amount: b.amount })),
    ...taskRows.filter((t) => t.due_date >= today).map((t): WeeklyItem => ({ kind: t.kind === 'renewal' ? 'renewal' : 'task', id: t.id, title: t.title, date: t.due_date })),
    ...eventRows.filter((e) => !e.busy_only).map((e): WeeklyItem => ({ kind: 'event', id: e.id, title: e.title, date: String(e.starts_at).slice(0, 10), time: e.all_day ? null : String(e.starts_at).slice(11, 16) })),
  ].sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''))

  const doers = (done.results as any[]).filter((d) => d.user_id)
  const subs = await buildSubscriptions(env, householdId).catch(() => [])

  return {
    weekStart: start,
    weekEnd: end,
    ahead: {
      billsCount: billRows.length,
      billsTotal: billRows.filter((b) => b.currency === 'ILS').reduce((s, b) => s + b.amount, 0),
      overdueCount: (overdue.results[0] as any).n,
      tasksCount: taskRows.filter((t) => t.kind !== 'renewal' || t.due_date <= end).length,
      eventsCount: eventRows.length,
      shoppingCount: (shopping.results[0] as any).n,
      items: items.slice(0, 7),
    },
    past: {
      paidCount: (paid.results[0] as any).n,
      paidTotal: (paid.results[0] as any).total,
      newBillsCount: (fresh.results[0] as any).n,
      newBillsTotal: (fresh.results[0] as any).total,
      tasksDone: (done.results as any[]).reduce((s, d) => s + d.n, 0),
      topDoer: doers.length ? { userId: doers[0].user_id, name: doers[0].name, count: doers[0].n } : null,
    },
    priceUps: subs.filter((s) => s.priceUp && daysBetween(s.priceUp.since, today) <= 60).map((s) => ({ provider: s.provider, pct: (s.priceUp as { pct: number }).pct })),
  }
}
