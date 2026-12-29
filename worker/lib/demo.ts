// Sample household for local development (DEV_LOGIN=true on localhost only).

import { addDays, addMonths, todayIn } from '../../shared/dates'
import type { Env } from '../env'
import { newId } from './crypto'

export async function seedDemo(env: Env): Promise<string> {
  const existing = await env.DB.prepare(`SELECT id FROM users WHERE google_sub = 'demo-1'`).first<{ id: string }>()
  if (existing) return existing.id

  const today = todayIn('Asia/Jerusalem')
  const a = newId()
  const b = newId()
  const h = newId()
  const db = env.DB
  const s: D1PreparedStatement[] = [
    db.prepare(`INSERT INTO users (id, google_sub, email, name) VALUES (?, 'demo-1', 'noa@example.com', 'נועה כהן')`).bind(a),
    db.prepare(`INSERT INTO users (id, google_sub, email, name) VALUES (?, 'demo-2', 'daniel@example.com', 'דניאל כהן')`).bind(b),
    db.prepare('INSERT INTO user_prefs (user_id, gmail_enabled, calendar_enabled) VALUES (?, 1, 1)').bind(a),
    db.prepare('INSERT INTO user_prefs (user_id) VALUES (?)').bind(b),
    db.prepare(`INSERT INTO households (id, name, last_sync_at) VALUES (?, 'משפחת כהן', datetime('now', '-2 hours'))`).bind(h),
    db.prepare(`INSERT INTO members (household_id, user_id, role, color) VALUES (?, ?, 'owner', 'pine')`).bind(h, a),
    db.prepare(`INSERT INTO members (household_id, user_id, role, color) VALUES (?, ?, 'member', 'apricot')`).bind(h, b),
  ]

  const fixed = [
    { name: 'חברת החשמל', cat: 'electricity', amount: 52000, freq: 'bimonthly', every: 2, day: 20, email: 1 },
    { name: 'מי אביבים', cat: 'water', amount: 24000, freq: 'bimonthly', every: 2, day: 15, email: 1 },
    { name: 'עיריית תל אביב', cat: 'arnona', amount: 118000, freq: 'bimonthly', every: 2, day: 1, email: 1 },
    { name: 'סופרגז', cat: 'gas', amount: 9000, freq: 'bimonthly', every: 2, day: 10, email: 1 },
    { name: 'בזק', cat: 'internet', amount: 11990, freq: 'monthly', every: 1, day: 5, email: 1 },
    { name: 'פרטנר', cat: 'phone', amount: 8900, freq: 'monthly', every: 1, day: 8, email: 1 },
    { name: 'Google', cat: 'cloud', amount: 790, freq: 'monthly', every: 1, day: 3, email: 1 },
    { name: 'Netflix', cat: 'cloud', amount: 5490, freq: 'monthly', every: 1, day: 12, email: 1 },
    { name: 'שכר דירה', cat: 'rent', amount: 650000, freq: 'monthly', every: 1, day: 1, email: 0 },
  ]
  const startMonth = addMonths(today, -12).slice(0, 7)
  for (const f of fixed) {
    const fid = newId()
    s.push(db.prepare('INSERT INTO fixed_expenses (id, household_id, name, category, provider, amount, frequency, day_of_month, start_month, from_email) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(fid, h, f.name, f.cat, f.name, f.amount, f.freq, f.day, startMonth, f.email))
    if (!f.email) continue
    for (let m = 12; m >= 0; m -= f.every) {
      const issue = addDays(addMonths(today, -m), -3)
      const due = addDays(issue, 14)
      // Seasonal swing for electricity, a jump in the latest bill to show an insight
      const swing = f.cat === 'electricity' ? 1 + 0.35 * Math.cos(((new Date(issue).getMonth() - 7) / 12) * 2 * Math.PI) : 1
      const bump = m === 0 && f.cat === 'electricity' ? 1.25 : 1
      const amount = Math.round((f.amount * swing * bump * (0.95 + Math.random() * 0.1)) / 10) * 10
      const status = m === 0 ? (f.cat === 'phone' ? 'autopay' : 'open') : 'paid'
      s.push(
        db.prepare(`INSERT INTO bills (id, household_id, category, provider, title, amount, issue_date, due_date, status, paid_at, source, source_ref, fixed_expense_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'gmail', ?, ?)`)
          .bind(newId(), h, f.cat, f.name, `חשבון ${f.name}`, amount, issue, due, status, status === 'paid' ? due : null, `demo:${f.name}:${m}`, fid),
      )
    }
  }
  s.push(db.prepare(`INSERT INTO bills (id, household_id, category, provider, title, amount, issue_date, due_date, status, source) VALUES (?, ?, 'water', 'מי אביבים', 'חשבון מים', 26350, ?, ?, 'open', 'manual')`).bind(newId(), h, addDays(today, -20), addDays(today, -2)))

  s.push(
    db.prepare(`INSERT INTO incomes (id, household_id, name, member_id, amount, frequency, day_of_month, start_month) VALUES (?, ?, 'משכורת נועה', ?, 1650000, 'monthly', 10, ?)`).bind(newId(), h, a, startMonth),
    db.prepare(`INSERT INTO incomes (id, household_id, name, member_id, amount, frequency, day_of_month, start_month) VALUES (?, ?, 'משכורת דניאל', ?, 1420000, 'monthly', 9, ?)`).bind(newId(), h, b, startMonth),
    db.prepare(`INSERT INTO incomes (id, household_id, name, amount, frequency, day_of_month, start_month, end_month) VALUES (?, ?, 'דמי לידה', 480000, 'monthly', 15, ?, ?)`).bind(newId(), h, addMonths(today, -2).slice(0, 7), addMonths(today, 1).slice(0, 7)),
  )

  const tasks: [string, string | null, number, string][] = [
    ['להוריד את הזבל', b, 0, 'daily'],
    ['לקבוע תור לרופא ילדים', a, 1, 'none'],
    ['להחליף פילטר במזגן', b, -2, 'none'],
    ['קניות לשבת', a, 2, 'weekly'],
    ['לחדש ביטוח רכב', null, 9, 'yearly'],
  ]
  for (const [title, who, d, rec] of tasks) s.push(db.prepare('INSERT INTO tasks (id, household_id, title, assignee_id, due_date, recurrence, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(newId(), h, title, who, addDays(today, d), rec, a))
  s.push(db.prepare(`INSERT INTO tasks (id, household_id, title, done, done_at, done_by) VALUES (?, ?, 'לשלם ועד בית', 1, ?, ?)`).bind(newId(), h, addDays(today, -1), a))

  const events: [string, number, string, string, string | null][] = [
    ['ארוחת ערב אצל ההורים', 1, '19:30', '22:00', a],
    ['חיסון שנתי', 3, '09:00', '09:30', b],
    ['', 2, '14:00', '15:00', b],
    ['יום הולדת לסבתא', 6, '', '', null],
  ]
  for (const [title, d, from, to, owner] of events) {
    const day = addDays(today, d)
    const allDay = !from
    s.push(
      db.prepare(`INSERT INTO events (id, household_id, title, starts_at, ends_at, all_day, source, owner_id, busy_only, google_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(
        newId(), h, title, allDay ? day : `${day}T${from}:00+02:00`, allDay ? addDays(day, 1) : `${day}T${to}:00+02:00`, allDay ? 1 : 0, owner ? 'google' : 'app', owner, title ? 0 : 1, owner ? `demo:${d}` : null,
      ),
    )
  }
  s.push(
    db.prepare(`INSERT INTO reminders (id, household_id, title, kind, amount, next_due, recurrence) VALUES (?, ?, 'שכר דירה לבעל הבית', 'rent', 650000, ?, 'monthly')`).bind(newId(), h, addDays(today, 3)),
    db.prepare(`INSERT INTO reminders (id, household_id, title, kind, next_due, recurrence) VALUES (?, ?, 'טסט לרכב', 'other', ?, 'yearly')`).bind(newId(), h, addDays(today, 40)),
  )
  for (let i = 0; i < s.length; i += 50) await db.batch(s.slice(i, i + 50))
  return a
}
