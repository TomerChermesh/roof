import { Hono, type Context } from 'hono'
import { nextOccurrence, todayIn } from '../../shared/dates'
import type { Me } from '../../shared/types'
import type { AppEnv } from '../env'
import { newId } from '../lib/crypto'
import { buildDashboard, buildStats } from '../lib/dashboard'
import { accessTokenFor, calendarList, gmailAttachment, GoogleAuthError, SCOPES } from '../lib/google'
import { createHousehold, createInvite, deleteAccount, leaveHousehold } from '../lib/households'
import { FIXED_WITH_AVG, toBill, toEvent, toFixed, toIncome, toReminder, toTask } from '../lib/mappers'
import { destroySession, requireHousehold, requireUser } from '../lib/session'
import { linkFixedExpense, reconcileHousehold, settleMatchingBill, syncHousehold } from '../lib/sync'
import { house } from './house'
import { subscriptions } from './subscriptions'
import { buildWeekly } from '../lib/weekly'
import { shopping } from './shopping'
import { int, oneOf, readBody, str, ValidationError, type FieldSpec } from '../lib/validate'

/* eslint-disable @typescript-eslint/no-explicit-any */

export const api = new Hono<AppEnv>()

api.onError((err, c) => {
  if (err instanceof ValidationError) return c.json({ error: 'invalid', field: err.field }, 400)
  console.error(err)
  return c.json({ error: 'server' }, 500)
})

api.use('*', requireUser)

const hid = (c: Context<AppEnv>) => c.get('user').householdId as string

async function json(c: Context<AppEnv>): Promise<unknown> {
  try {
    return await c.req.json()
  } catch {
    throw new ValidationError('body')
  }
}

async function assertMember(c: Context<AppEnv>, userId: unknown): Promise<void> {
  if (userId === null || userId === undefined) return
  const row = await c.env.DB.prepare('SELECT 1 FROM members WHERE household_id = ? AND user_id = ?').bind(hid(c), userId).first()
  if (!row) throw new ValidationError('member')
}

// ---------- Me & household ----------

api.get('/me', async (c) => {
  const u = c.get('user')
  const prefs = await c.env.DB.prepare('SELECT * FROM user_prefs WHERE user_id = ?').bind(u.id).first<any>()
  const tokens = await c.env.DB.prepare('SELECT scopes, refresh_token_enc FROM google_tokens WHERE user_id = ?').bind(u.id).first<{ scopes: string; refresh_token_enc: string | null }>()
  const scopes = tokens?.refresh_token_enc ? tokens.scopes.split(' ') : []
  let household: Me['household'] = null
  let members: Me['members'] = []
  if (u.householdId) {
    const h = await c.env.DB.prepare('SELECT * FROM households WHERE id = ?').bind(u.householdId).first<any>()
    household = { id: h.id, name: h.name, syncHour: h.sync_hour, timezone: h.timezone, lastSyncAt: h.last_sync_at }
    const rows = await c.env.DB.prepare('SELECT u.id, u.name, u.email, u.picture, m.role, m.color FROM members m JOIN users u ON u.id = m.user_id WHERE m.household_id = ? ORDER BY m.joined_at').bind(u.householdId).all<any>()
    members = rows.results
  }
  let calendarIds: string[] = ['primary']
  try {
    calendarIds = JSON.parse(prefs?.calendar_ids ?? '["primary"]')
  } catch {
    /* keep default */
  }
  const me: Me = {
    user: { id: u.id, name: u.name, email: u.email, picture: u.picture },
    household,
    members,
    google: {
      gmail: Boolean(prefs?.gmail_enabled) && scopes.includes(SCOPES.gmail),
      calendar: Boolean(prefs?.calendar_enabled) && scopes.includes(SCOPES.calendar),
      calendarIds,
      calendarDetails: Boolean(prefs?.calendar_details ?? 1),
      lastError: prefs?.last_sync_error ?? null,
    },
  }
  return c.json(me)
})

api.post('/households', async (c) => {
  if (c.get('user').householdId) return c.json({ error: 'already_member' }, 409)
  const { name } = readBody(await json(c), { name: { col: 'name', type: str(60), required: true } }, false) as { name: string }
  const id = await createHousehold(c.env, c.get('user').id, name)
  return c.json({ id })
})

api.patch('/household', requireHousehold, async (c) => {
  const data = readBody(await json(c), { name: { col: 'name', type: str(60), required: true }, syncHour: { col: 'sync_hour', type: int(0, 23), required: true } }, true)
  const cols = Object.keys(data)
  if (cols.length) await c.env.DB.prepare(`UPDATE households SET ${cols.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).bind(...Object.values(data), hid(c)).run()
  return c.json({ ok: true })
})

api.post('/household/invite', requireHousehold, async (c) => {
  const { token, expiresAt } = await createInvite(c.env, hid(c), c.get('user').id)
  return c.json({ url: `${c.env.APP_URL}/join/${token}`, expiresAt })
})

api.delete('/household/members/:id', requireHousehold, async (c) => {
  const target = c.req.param('id')
  if (c.get('user').role !== 'owner' || target === c.get('user').id) return c.json({ error: 'forbidden' }, 403)
  await assertMember(c, target)
  await leaveHousehold(c.env, target, hid(c))
  await c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(target).run()
  return c.json({ ok: true })
})

api.post('/household/leave', requireHousehold, async (c) => {
  await leaveHousehold(c.env, c.get('user').id, hid(c))
  return c.json({ ok: true })
})

api.delete('/account', async (c) => {
  await deleteAccount(c.env, c.get('user').id)
  await destroySession(c)
  return c.json({ ok: true })
})

// ---------- Generic household resources ----------

interface Resource {
  path: string
  table: string
  fields: Record<string, FieldSpec>
  map: (r: any) => unknown
  order: string
  memberCols?: string[]
  select?: string
}

function resource(r: Resource) {
  const base = `/${r.path}`
  api.get(base, requireHousehold, async (c) => {
    const rows = await c.env.DB.prepare(`${r.select ?? `SELECT * FROM ${r.table} WHERE household_id = ?`} ORDER BY ${r.order} LIMIT 500`).bind(hid(c)).all()
    return c.json(rows.results.map(r.map))
  })
  api.post(base, requireHousehold, async (c) => {
    const data = readBody(await json(c), r.fields, false)
    for (const col of r.memberCols ?? []) await assertMember(c, data[col])
    const id = newId()
    const cols = Object.keys(data)
    await c.env.DB.prepare(`INSERT INTO ${r.table} (id, household_id, ${cols.join(', ')}) VALUES (?, ?, ${cols.map(() => '?').join(', ')})`).bind(id, hid(c), ...Object.values(data)).run()
    const row = await c.env.DB.prepare(`SELECT * FROM ${r.table} WHERE id = ?`).bind(id).first()
    return c.json(r.map(row), 201)
  })
  api.patch(`${base}/:id`, requireHousehold, async (c) => {
    const data = readBody(await json(c), r.fields, true)
    for (const col of r.memberCols ?? []) if (col in data) await assertMember(c, data[col])
    const cols = Object.keys(data)
    if (cols.length) {
      const res = await c.env.DB.prepare(`UPDATE ${r.table} SET ${cols.map((k) => `${k} = ?`).join(', ')} WHERE id = ? AND household_id = ?`).bind(...Object.values(data), c.req.param('id'), hid(c)).run()
      if (!res.meta.changes) return c.json({ error: 'not_found' }, 404)
    }
    const row = await c.env.DB.prepare(`SELECT * FROM ${r.table} WHERE id = ? AND household_id = ?`).bind(c.req.param('id'), hid(c)).first()
    return row ? c.json(r.map(row)) : c.json({ error: 'not_found' }, 404)
  })
  api.delete(`${base}/:id`, requireHousehold, async (c) => {
    await c.env.DB.prepare(`DELETE FROM ${r.table} WHERE id = ? AND household_id = ?`).bind(c.req.param('id'), hid(c)).run()
    return c.json({ ok: true })
  })
}

const recurrence = oneOf(['none', 'daily', 'weekly', 'monthly', 'quarterly', 'semiannual', 'yearly'])

// Bills have their own create, so a manual bill also lands under its fixed expense
api.post('/bills', requireHousehold, async (c) => {
  const body = (await json(c)) as Record<string, unknown>
  const data = readBody(body, billFields, false) as any
  const fixedId = data.fixed_expense_id ?? (await linkFixedExpense(c.env, hid(c), { category: data.category, provider: data.provider, amount: data.amount, issueDate: data.issue_date, dueDate: data.due_date, currency: 'ILS' }))
  const id = newId()
  await c.env.DB.prepare(
    `INSERT INTO bills (id, household_id, category, provider, title, amount, issue_date, due_date, period_start, period_end, status, paid_at, note, fixed_expense_id, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, hid(c), data.category, data.provider, data.title, data.amount, data.issue_date, data.due_date, data.period_start, data.period_end, data.status ?? 'open', data.status === 'paid' ? data.issue_date : null, data.note, fixedId, c.get('user').id)
    .run()
  return c.json(toBill(await c.env.DB.prepare('SELECT * FROM bills WHERE id = ?').bind(id).first<any>()), 201)
})

const billFields: Record<string, FieldSpec> = {
  category: { col: 'category', type: { kind: 'category' }, required: true },
  provider: { col: 'provider', type: str(80), required: true },
  title: { col: 'title', type: str(140) },
  amount: { col: 'amount', type: { kind: 'amount' }, required: true },
  issueDate: { col: 'issue_date', type: { kind: 'date' }, required: true },
  dueDate: { col: 'due_date', type: { kind: 'date' } },
  periodStart: { col: 'period_start', type: { kind: 'date' } },
  periodEnd: { col: 'period_end', type: { kind: 'date' } },
  status: { col: 'status', type: oneOf(['open', 'paid', 'autopay']) },
  note: { col: 'note', type: str(500) },
  fixedExpenseId: { col: 'fixed_expense_id', type: str(40) },
  amountStatus: { col: 'amount_status', type: oneOf(['ok', 'guess', 'missing', 'pending']) },
}

api.post('/bills/:id/pay', requireHousehold, async (c) => {
  const { paid } = (await json(c)) as { paid?: boolean }
  const tz = (await c.env.DB.prepare('SELECT timezone FROM households WHERE id = ?').bind(hid(c)).first<{ timezone: string }>())?.timezone ?? 'Asia/Jerusalem'
  await c.env.DB.prepare(`UPDATE bills SET status = ?, paid_at = ?, updated_at = datetime('now') WHERE id = ? AND household_id = ?`)
    .bind(paid === false ? 'open' : 'paid', paid === false ? null : todayIn(tz), c.req.param('id'), hid(c))
    .run()
  return c.json(toBill(await c.env.DB.prepare('SELECT * FROM bills WHERE id = ?').bind(c.req.param('id')).first<any>()))
})

// The PDF of a bill from Gmail, read with the token of the member whose mailbox it came from
api.get('/bills/:id/pdf', requireHousehold, async (c) => {
  const b = await c.env.DB.prepare('SELECT source_ref, attachment_id, source_user_id FROM bills WHERE id = ? AND household_id = ?').bind(c.req.param('id'), hid(c)).first<{ source_ref: string | null; attachment_id: string | null; source_user_id: string | null }>()
  if (!b?.attachment_id || !b.source_ref?.startsWith('gmail:') || !b.source_user_id) return c.json({ error: 'not_found' }, 404)
  try {
    const { token } = await accessTokenFor(c.env, b.source_user_id)
    const bytes = await gmailAttachment(token, b.source_ref.slice(6), b.attachment_id)
    return new Response(bytes, { headers: { 'content-type': 'application/pdf', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } })
  } catch (e) {
    if (e instanceof GoogleAuthError) return c.json({ error: 'google_reconnect' }, 409)
    throw e
  }
})

// What the app read from a bill's PDF
api.post('/bills/:id/resolve', requireHousehold, async (c) => {
  const body = (await json(c)) as { amount?: unknown; credit?: unknown; confidence?: unknown; dueDate?: unknown; periodStart?: unknown; periodEnd?: unknown; category?: unknown; autopay?: unknown; paid?: unknown }
  const b = await c.env.DB.prepare('SELECT * FROM bills WHERE id = ? AND household_id = ?').bind(c.req.param('id'), hid(c)).first<any>()
  if (!b) return c.json({ error: 'not_found' }, 404)
  if (b.amount_status !== 'pending') return c.json(toBill(b))
  const amount = typeof body.amount === 'number' && Number.isInteger(body.amount) && body.amount > 0 && body.amount < 100_000_00 ? body.amount : null
  const status = amount === null ? 'missing' : body.confidence === 'guess' ? 'guess' : 'ok'
  const date = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)
  const category = typeof body.category === 'string' && ['electricity', 'water', 'arnona', 'internet'].includes(body.category) && ['phone', 'internet', 'other'].includes(b.category) ? body.category : b.category
  let billStatus = b.status
  if (amount !== null && body.credit === true) {
    // A credit note: stored as a negative amount, with nothing to pay
    await c.env.DB.prepare(`UPDATE bills SET amount = ?, amount_status = 'ok', category = ?, status = 'paid', paid_at = COALESCE(paid_at, issue_date), updated_at = datetime('now') WHERE id = ?`)
      .bind(-amount, category, b.id)
      .run()
    return c.json(toBill(await c.env.DB.prepare('SELECT * FROM bills WHERE id = ?').bind(b.id).first<any>()))
  }
  if (body.paid === true) billStatus = 'paid'
  else if (body.autopay === true && billStatus === 'open') billStatus = 'autopay'

  // A receipt for a bill already on file settles it, and the duplicate goes
  if (amount !== null && billStatus === 'paid' && (await settleMatchingBill(c.env, hid(c), { category, amount, issueDate: b.issue_date }))) {
    await c.env.DB.prepare('DELETE FROM bills WHERE id = ?').bind(b.id).run()
    return c.json({ ok: true, merged: true })
  }
  const fixedId = b.fixed_expense_id ?? (amount ? await linkFixedExpense(c.env, hid(c), { category, provider: b.provider, amount, issueDate: b.issue_date, dueDate: date(body.dueDate) ?? b.due_date, currency: 'ILS' }) : null)
  await c.env.DB.prepare(
    `UPDATE bills SET amount = ?, amount_status = ?, category = ?, status = ?, paid_at = CASE WHEN ? = 'paid' THEN COALESCE(paid_at, issue_date) ELSE paid_at END,
       due_date = COALESCE(due_date, ?), period_start = COALESCE(period_start, ?), period_end = COALESCE(period_end, ?), fixed_expense_id = ?, updated_at = datetime('now')
     WHERE id = ?`,
  )
    .bind(amount ?? 0, status, category, billStatus, billStatus, date(body.dueDate), date(body.periodStart), date(body.periodEnd), fixedId, b.id)
    .run()
  // The receipt may have been read before its bill: pair them now that both amounts are known
  if (amount !== null && (await reconcileHousehold(c.env, hid(c))) > 0) {
    const still = await c.env.DB.prepare('SELECT * FROM bills WHERE id = ?').bind(b.id).first<any>()
    if (!still) return c.json({ ok: true, merged: true })
    return c.json(toBill(still))
  }
  return c.json(toBill(await c.env.DB.prepare('SELECT * FROM bills WHERE id = ?').bind(b.id).first<any>()))
})

resource({ path: 'bills', table: 'bills', fields: billFields, map: toBill, order: 'issue_date DESC, created_at DESC' })

resource({
  path: 'fixed',
  table: 'fixed_expenses',
  select: FIXED_WITH_AVG,
  fields: {
    name: { col: 'name', type: str(80), required: true },
    category: { col: 'category', type: { kind: 'category' }, required: true },
    provider: { col: 'provider', type: str(80) },
    amount: { col: 'amount', type: { kind: 'amount' }, required: true },
    frequency: { col: 'frequency', type: oneOf(['monthly', 'bimonthly', 'yearly']), required: true },
    dayOfMonth: { col: 'day_of_month', type: int(1, 31) },
    startMonth: { col: 'start_month', type: { kind: 'month' }, required: true },
    endMonth: { col: 'end_month', type: { kind: 'month' } },
    active: { col: 'active', type: { kind: 'bool' } },
  },
  map: toFixed,
  order: 'f.category, f.name',
})

resource({
  path: 'incomes',
  table: 'incomes',
  fields: {
    name: { col: 'name', type: str(80), required: true },
    memberId: { col: 'member_id', type: str(40) },
    amount: { col: 'amount', type: { kind: 'amount' }, required: true },
    frequency: { col: 'frequency', type: oneOf(['monthly', 'once']), required: true },
    dayOfMonth: { col: 'day_of_month', type: int(1, 31) },
    startMonth: { col: 'start_month', type: { kind: 'month' }, required: true },
    endMonth: { col: 'end_month', type: { kind: 'month' } },
  },
  memberCols: ['member_id'],
  map: toIncome,
  order: 'amount DESC',
})

resource({
  path: 'tasks',
  table: 'tasks',
  fields: {
    title: { col: 'title', type: str(140), required: true },
    notes: { col: 'notes', type: str(1000) },
    assigneeId: { col: 'assignee_id', type: str(40) },
    dueDate: { col: 'due_date', type: { kind: 'date' } },
    recurrence: { col: 'recurrence', type: recurrence },
    kind: { col: 'kind', type: oneOf(['regular', 'maintenance', 'renewal']) },
    remindDays: { col: 'remind_days', type: int(0, 365) },
  },
  memberCols: ['assignee_id'],
  map: toTask,
  order: "done, COALESCE(due_date, '9999'), created_at DESC",
})

api.post('/tasks/:id/toggle', requireHousehold, async (c) => {
  const t = await c.env.DB.prepare('SELECT * FROM tasks WHERE id = ? AND household_id = ?').bind(c.req.param('id'), hid(c)).first<any>()
  if (!t) return c.json({ error: 'not_found' }, 404)
  const done = !t.done
  const stmts = [
    c.env.DB.prepare(`UPDATE tasks SET done = ?, done_at = ?, done_by = ? WHERE id = ?`).bind(done ? 1 : 0, done ? new Date().toISOString().slice(0, 10) : null, done ? c.get('user').id : null, t.id),
  ]
  // Finishing a repeating task schedules the next one
  if (done && t.recurrence !== 'none' && t.due_date) {
    const next = nextOccurrence(t.due_date, t.recurrence)
    if (next) {
      stmts.push(
        c.env.DB.prepare('INSERT INTO tasks (id, household_id, title, notes, assignee_id, due_date, recurrence, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(newId(), hid(c), t.title, t.notes, t.assignee_id, next, t.recurrence, t.created_by),
      )
    }
  }
  await c.env.DB.batch(stmts)
  return c.json({ ok: true, done })
})

// Events synced from Google are read-only here; only events made in the app can change
api.use('/events/:id', async (c, next) => {
  if (c.req.method === 'PATCH' || c.req.method === 'DELETE') {
    const e = await c.env.DB.prepare('SELECT source FROM events WHERE id = ? AND household_id = ?').bind(c.req.param('id'), hid(c)).first<{ source: string }>()
    if (e?.source === 'google') return c.json({ error: 'read_only' }, 403)
  }
  await next()
})

resource({
  path: 'events',
  table: 'events',
  fields: {
    title: { col: 'title', type: str(200), required: true },
    startsAt: { col: 'starts_at', type: { kind: 'datetime' }, required: true },
    endsAt: { col: 'ends_at', type: { kind: 'datetime' }, required: true },
    allDay: { col: 'all_day', type: { kind: 'bool' } },
    location: { col: 'location', type: str(200) },
    notes: { col: 'notes', type: str(1000) },
  },
  map: toEvent,
  order: 'starts_at',
  select: `SELECT * FROM events WHERE household_id = ? AND ends_at >= date('now', '-45 days')`,
})

resource({
  path: 'reminders',
  table: 'reminders',
  fields: {
    title: { col: 'title', type: str(140), required: true },
    kind: { col: 'kind', type: oneOf(['rent', 'payment', 'other']), required: true },
    amount: { col: 'amount', type: { kind: 'amount' } },
    nextDue: { col: 'next_due', type: { kind: 'date' }, required: true },
    recurrence: { col: 'recurrence', type: recurrence, required: true },
    active: { col: 'active', type: { kind: 'bool' } },
  },
  map: toReminder,
  order: 'active DESC, next_due',
})

api.post('/reminders/:id/done', requireHousehold, async (c) => {
  const r = await c.env.DB.prepare('SELECT * FROM reminders WHERE id = ? AND household_id = ?').bind(c.req.param('id'), hid(c)).first<any>()
  if (!r) return c.json({ error: 'not_found' }, 404)
  const next = nextOccurrence(r.next_due, r.recurrence)
  if (next) await c.env.DB.prepare('UPDATE reminders SET next_due = ? WHERE id = ?').bind(next, r.id).run()
  else await c.env.DB.prepare('UPDATE reminders SET active = 0 WHERE id = ?').bind(r.id).run()
  return c.json(toReminder(await c.env.DB.prepare('SELECT * FROM reminders WHERE id = ?').bind(r.id).first<any>()))
})

resource({
  path: 'rules',
  table: 'sender_rules',
  fields: { match: { col: 'match', type: str(120), required: true }, category: { col: 'category', type: { kind: 'category' }, required: true } },
  map: (r) => ({ id: r.id, match: r.match, category: r.category }),
  order: 'created_at',
})

// ---------- Dashboard & stats ----------

api.get('/dashboard', requireHousehold, async (c) => c.json(await buildDashboard(c.env, hid(c), c.get('user').id)))
api.get('/weekly', requireHousehold, async (c) => c.json(await buildWeekly(c.env, hid(c))))
api.get('/stats', requireHousehold, async (c) => c.json(await buildStats(c.env, hid(c))))

// ---------- Google & sync ----------

api.get('/google/calendars', async (c) => {
  try {
    const { token, scopes } = await accessTokenFor(c.env, c.get('user').id)
    if (!scopes.includes(SCOPES.calendar)) return c.json([])
    const list = await calendarList(token)
    return c.json(list.map((x) => ({ id: x.primary ? 'primary' : x.id, name: x.summary, color: x.backgroundColor ?? null, primary: Boolean(x.primary) })))
  } catch (e) {
    if (e instanceof GoogleAuthError) return c.json({ error: 'google_reconnect' }, 409)
    throw e
  }
})

api.patch('/prefs', async (c) => {
  const body = (await json(c)) as { calendarIds?: unknown; calendarDetails?: unknown }
  const sets: string[] = []
  const vals: unknown[] = []
  if (body.calendarIds !== undefined) {
    if (!Array.isArray(body.calendarIds) || body.calendarIds.length > 4 || !body.calendarIds.every((x) => typeof x === 'string' && x.length < 200)) throw new ValidationError('calendarIds')
    sets.push('calendar_ids = ?')
    vals.push(JSON.stringify(body.calendarIds))
  }
  if (body.calendarDetails !== undefined) {
    if (typeof body.calendarDetails !== 'boolean') throw new ValidationError('calendarDetails')
    sets.push('calendar_details = ?')
    vals.push(body.calendarDetails ? 1 : 0)
  }
  if (sets.length) await c.env.DB.prepare(`UPDATE user_prefs SET ${sets.join(', ')} WHERE user_id = ?`).bind(...vals, c.get('user').id).run()
  return c.json({ ok: true })
})

api.post('/google/disconnect', async (c) => {
  const { what } = (await json(c)) as { what?: string }
  const u = c.get('user')
  if (what === 'gmail') await c.env.DB.prepare('UPDATE user_prefs SET gmail_enabled = 0 WHERE user_id = ?').bind(u.id).run()
  else if (what === 'calendar') {
    await c.env.DB.batch([
      c.env.DB.prepare('UPDATE user_prefs SET calendar_enabled = 0 WHERE user_id = ?').bind(u.id),
      c.env.DB.prepare(`DELETE FROM events WHERE owner_id = ? AND source = 'google'`).bind(u.id),
    ])
  } else throw new ValidationError('what')
  return c.json({ ok: true })
})

api.post('/sync', requireHousehold, async (c) => {
  const { force } = ((await c.req.json().catch(() => ({}))) ?? {}) as { force?: boolean }
  const h = await c.env.DB.prepare('SELECT last_sync_at FROM households WHERE id = ?').bind(hid(c)).first<{ last_sync_at: string | null }>()
  const since = h?.last_sync_at ? Date.now() - Date.parse(h.last_sync_at + 'Z') : Infinity
  // Opening the app syncs at most every 15 minutes; the button at most every 20 seconds
  if (since < (force ? 20_000 : 15 * 60_000)) {
    return c.json({ ok: true, skipped: true, billsAdded: 0, eventsSynced: 0, errors: [], lastSyncAt: h?.last_sync_at ?? null })
  }
  return c.json(await syncHousehold(c.env, hid(c), force ? 'button' : 'open'))
})

api.route('/shopping', shopping)
api.route('/house', house)
api.route('/subscriptions', subscriptions)
