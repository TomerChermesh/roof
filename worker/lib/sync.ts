// Pulls bills from Gmail and events from Google Calendar for one member.
// Each member syncs in their own Worker invocation (see syncHousehold) so we stay
// inside the per-request subrequest limit.

import { DEFAULT_FREQUENCY, type Category } from '../../shared/categories'
import { addDays, todayIn } from '../../shared/dates'
import type { SyncResult } from '../../shared/types'
import type { Env } from '../env'
import { newId } from './crypto'
import { accessTokenFor, calendarEvents, GoogleAuthError, gmailGet, gmailLabels, gmailSearch, messageParts, SCOPES } from './google'
import { MONTHS_PER } from './mappers'
import { labelCategory, labelQuery } from '../../shared/labels'
import { PAIRED_CATEGORIES, pairReceipts, type ReconcileBill } from '../../shared/reconcile'
import { gmailQuery, htmlToText, parseEmail, type ParsedBill } from '../../shared/receipts'

const MAX_MESSAGES_PER_RUN = 30
/** How far back the first sync reads, so stats start with real history. */
const FIRST_SYNC_DAYS = 730

interface Prefs {
  gmail_enabled: number
  calendar_enabled: number
  calendar_ids: string
  calendar_details: number
  last_gmail_sync_at: string | null
}

export async function linkFixedExpense(env: Env, householdId: string, bill: Pick<ParsedBill, 'category' | 'provider' | 'amount' | 'issueDate' | 'dueDate' | 'currency'>): Promise<string | null> {
  if (bill.category === 'other' || bill.currency !== 'ILS') return null
  const existing = await env.DB.prepare(
    `SELECT id FROM fixed_expenses WHERE household_id = ? AND category = ? AND active = 1 AND (provider IS NULL OR provider = ?)
     ORDER BY (provider = ?) DESC LIMIT 1`,
  )
    .bind(householdId, bill.category, bill.provider, bill.provider)
    .first<{ id: string }>()
  if (existing) return existing.id
  const id = newId()
  const day = bill.dueDate ? Number(bill.dueDate.slice(8, 10)) : null
  await env.DB.prepare(
    `INSERT INTO fixed_expenses (id, household_id, name, category, provider, amount, frequency, day_of_month, start_month, from_email)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
  )
    .bind(id, householdId, bill.provider, bill.category, bill.provider, bill.amount, DEFAULT_FREQUENCY[bill.category as Category], day, bill.issueDate.slice(0, 7))
    .run()
  return id
}

/**
 * A paid receipt for a bill already on file settles that bill instead of adding a second one.
 * Returns true when it did.
 */
/**
 * A fixed expense found in email whose bills stopped coming (a previous apartment, a cancelled
 * plan) stops counting: it ends at the month of its last bill once three periods have passed.
 */
export async function endStaleFixed(env: Env, householdId: string, today: string): Promise<number> {
  const rows = await env.DB.prepare(
    `SELECT f.id, f.frequency, MAX(b.issue_date) AS last FROM fixed_expenses f JOIN bills b ON b.fixed_expense_id = f.id
     WHERE f.household_id = ? AND f.from_email = 1 AND f.active = 1 AND f.end_month IS NULL GROUP BY f.id`,
  )
    .bind(householdId)
    .all<{ id: string; frequency: keyof typeof MONTHS_PER; last: string }>()
  const stale = rows.results.filter((r) => {
    const months = (Number(today.slice(0, 4)) - Number(r.last.slice(0, 4))) * 12 + Number(today.slice(5, 7)) - Number(r.last.slice(5, 7))
    return months > Math.max(4, 3 * (MONTHS_PER[r.frequency] ?? 1))
  })
  if (stale.length) await env.DB.batch(stale.map((r) => env.DB.prepare('UPDATE fixed_expenses SET end_month = ? WHERE id = ?').bind(r.last.slice(0, 7), r.id)))
  return stale.length
}

/** Settles bills with the receipts that came in as separate mails, and drops the duplicates. */
export async function reconcileHousehold(env: Env, householdId: string): Promise<number> {
  const rows = await env.DB.prepare(
    `SELECT id, category, amount, status, issue_date, period_start FROM bills
     WHERE household_id = ? AND amount > 0 AND amount_status IN ('ok','guess') AND category IN (${PAIRED_CATEGORIES.map(() => '?').join(',')})`,
  )
    .bind(householdId, ...PAIRED_CATEGORIES)
    .all<ReconcileBill>()
  const pairs = pairReceipts(rows.results)
  if (!pairs.length) return 0
  await env.DB.batch(
    pairs.flatMap((p) => [
      env.DB.prepare(`UPDATE bills SET status = 'paid', paid_at = COALESCE(paid_at, ?), updated_at = datetime('now') WHERE id = ?`).bind(p.paidAt, p.keep),
      env.DB.prepare('DELETE FROM bills WHERE id = ?').bind(p.drop),
    ]),
  )
  return pairs.length
}

export async function settleMatchingBill(env: Env, householdId: string, bill: { category: string; amount: number; issueDate: string }): Promise<boolean> {
  const match = await env.DB.prepare(
    `SELECT id FROM bills WHERE household_id = ? AND category = ? AND amount = ? AND status IN ('open','autopay')
     AND issue_date >= date(?, '-120 days') ORDER BY issue_date DESC LIMIT 1`,
  )
    .bind(householdId, bill.category, bill.amount, bill.issueDate)
    .first<{ id: string }>()
  if (!match) return false
  await env.DB.prepare(`UPDATE bills SET status = 'paid', paid_at = ?, updated_at = datetime('now') WHERE id = ?`).bind(bill.issueDate, match.id).run()
  return true
}

async function syncGmail(env: Env, token: string, userId: string, householdId: string, prefs: Prefs, tz: string): Promise<{ added: number; remaining: number }> {
  const rules = (await env.DB.prepare('SELECT match, category FROM sender_rules WHERE household_id = ?').bind(householdId).all<{ match: string; category: Category }>()).results
  const today = todayIn(tz)
  const since = prefs.last_gmail_sync_at
    ? Math.max(3, Math.ceil((Date.now() - Date.parse(prefs.last_gmail_sync_at + 'Z')) / 86400000) + 2)
    : FIRST_SYNC_DAYS
  // Labels named after a category ("Home/Arnona", "חשמל") bring in and classify the mail filed there
  const labelCats = new Map<string, Category>()
  const labelTerms: string[] = []
  for (const l of await gmailLabels(token)) {
    const cat = l.type === 'user' ? labelCategory(l.name) : null
    if (!cat) continue
    labelCats.set(l.id, cat)
    labelTerms.push(labelQuery(l.name))
  }
  const ids = await gmailSearch(token, gmailQuery(Math.min(since, FIRST_SYNC_DAYS), rules, labelTerms.slice(0, 20)), 500)
  if (ids.length === 0) return { added: 0, remaining: 0 }

  const seen = new Set<string>()
  for (let i = 0; i < ids.length; i += 90) {
    const chunk = ids.slice(i, i + 90)
    const rows = await env.DB.prepare(`SELECT message_id FROM gmail_seen WHERE household_id = ? AND message_id IN (${chunk.map(() => '?').join(',')})`)
      .bind(householdId, ...chunk)
      .all<{ message_id: string }>()
    rows.results.forEach((r) => seen.add(r.message_id))
  }
  const unseen = ids.filter((id) => !seen.has(id))
  const fresh = unseen.slice(0, MAX_MESSAGES_PER_RUN)

  let added = 0
  for (const id of fresh) {
    const msg = await gmailGet(token, id)
    const parts = messageParts(msg)
    const date = todayIn(tz, new Date(Number(msg.internalDate)))
    const text = parts.plain.trim() ? parts.plain : htmlToText(parts.html)
    const labelled = (msg.labelIds ?? []).map((l) => labelCats.get(l)).find(Boolean) ?? null
    const bill = parseEmail({ from: parts.from, subject: parts.subject, text, date: date > today ? today : date }, rules, { hasPdf: Boolean(parts.pdfId), labelCategory: labelled })
    const stmts = [env.DB.prepare('INSERT OR IGNORE INTO gmail_seen (household_id, message_id) VALUES (?, ?)').bind(householdId, id)]
    const settled = bill && bill.amount !== null && bill.status === 'paid' && (await settleMatchingBill(env, householdId, { category: bill.category, amount: bill.amount, issueDate: bill.issueDate }))
    if (bill && !settled) {
      // With no amount in the email, the app reads it from the PDF the next time it opens
      const pending = bill.amount === null
      const fixedId = pending ? null : await linkFixedExpense(env, householdId, { ...bill, amount: bill.amount as number })
      stmts.push(
        env.DB.prepare(
          `INSERT OR IGNORE INTO bills (id, household_id, category, provider, title, amount, currency, issue_date, due_date, period_start, period_end, status, paid_at, source, source_ref, source_user_id, fixed_expense_id, amount_status, attachment_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'gmail', ?, ?, ?, ?, ?)`,
        ).bind(
          newId(), householdId, bill.category, bill.provider, bill.title, bill.amount ?? 0, bill.currency, bill.issueDate, bill.dueDate,
          bill.periodStart, bill.periodEnd, bill.status, bill.status === 'paid' ? bill.issueDate : null, `gmail:${id}`, userId, fixedId,
          pending ? 'pending' : 'ok', parts.pdfId,
        ),
      )
      added++
    }
    await env.DB.batch(stmts)
  }
  return { added, remaining: unseen.length - fresh.length }
}

async function syncCalendar(env: Env, token: string, userId: string, householdId: string, prefs: Prefs): Promise<number> {
  let calendarIds: string[] = []
  try {
    calendarIds = JSON.parse(prefs.calendar_ids)
  } catch {
    calendarIds = ['primary']
  }
  const now = Date.now()
  const timeMin = new Date(now - 30 * 86400000).toISOString()
  const timeMax = new Date(now + 120 * 86400000).toISOString()
  const keep = new Set<string>()
  const stmts: D1PreparedStatement[] = []

  for (const calId of calendarIds.slice(0, 4)) {
    const events = await calendarEvents(token, calId, timeMin, timeMax)
    for (const e of events) {
      if (e.status === 'cancelled' || e.transparency === 'transparent') continue
      const allDay = Boolean(e.start.date)
      const starts = e.start.dateTime ?? e.start.date
      const ends = e.end.dateTime ?? e.end.date
      if (!starts || !ends) continue
      const gid = `${calId}:${e.id}`
      keep.add(gid)
      const busy = !prefs.calendar_details || e.visibility === 'private' || e.visibility === 'confidential'
      stmts.push(
        env.DB.prepare(
          `INSERT INTO events (id, household_id, title, starts_at, ends_at, all_day, location, source, google_id, owner_id, busy_only, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'google', ?, ?, ?, datetime('now'))
           ON CONFLICT(household_id, owner_id, google_id) DO UPDATE SET
             title = excluded.title, starts_at = excluded.starts_at, ends_at = excluded.ends_at, all_day = excluded.all_day,
             location = excluded.location, busy_only = excluded.busy_only, updated_at = datetime('now')`,
        ).bind(newId(), householdId, busy ? '' : (e.summary ?? '').slice(0, 200), starts, ends, allDay ? 1 : 0, busy ? null : (e.location ?? null), gid, userId, busy ? 1 : 0),
      )
    }
  }
  for (let i = 0; i < stmts.length; i += 50) await env.DB.batch(stmts.slice(i, i + 50))

  // Remove events that were deleted in Google, or come from a calendar no longer shared
  const existing = await env.DB.prepare(`SELECT id, google_id FROM events WHERE household_id = ? AND owner_id = ? AND source = 'google' AND starts_at >= ?`)
    .bind(householdId, userId, timeMin.slice(0, 10))
    .all<{ id: string; google_id: string }>()
  const stale = existing.results.filter((r) => !keep.has(r.google_id)).map((r) => r.id)
  for (let i = 0; i < stale.length; i += 90) {
    const chunk = stale.slice(i, i + 90)
    await env.DB.prepare(`DELETE FROM events WHERE id IN (${chunk.map(() => '?').join(',')})`).bind(...chunk).run()
  }
  return keep.size
}

export async function syncUser(env: Env, userId: string, householdId: string, reason: string, opts: { calendar?: boolean } = {}): Promise<SyncResult & { remaining?: number }> {
  const prefs = await env.DB.prepare('SELECT * FROM user_prefs WHERE user_id = ?').bind(userId).first<Prefs>()
  const household = await env.DB.prepare('SELECT timezone FROM households WHERE id = ?').bind(householdId).first<{ timezone: string }>()
  const result: SyncResult & { remaining?: number } = { ok: true, billsAdded: 0, eventsSynced: 0, errors: [], lastSyncAt: null }
  if (!prefs || !household || (!prefs.gmail_enabled && !prefs.calendar_enabled)) return { ...result, skipped: true }

  const runId = newId()
  await env.DB.prepare('INSERT INTO sync_runs (id, household_id, user_id, reason) VALUES (?, ?, ?, ?)').bind(runId, householdId, userId, reason).run()
  let error: string | null = null
  try {
    const { token, scopes } = await accessTokenFor(env, userId)
    if (prefs.gmail_enabled && scopes.includes(SCOPES.gmail)) {
      const g = await syncGmail(env, token, userId, householdId, prefs, household.timezone)
      result.billsAdded = g.added
      result.remaining = g.remaining
      // Move the window forward only once everything in it has been read; until then the
      // backlog flag lets the next round (or the hourly job) carry on from the same window
      await env.DB.prepare(
        g.remaining > 0
          ? 'UPDATE user_prefs SET gmail_backlog = 1 WHERE user_id = ?'
          : `UPDATE user_prefs SET last_gmail_sync_at = datetime('now'), gmail_backlog = 0 WHERE user_id = ?`,
      ).bind(userId).run()
    }
    if (opts.calendar !== false && prefs.calendar_enabled && scopes.includes(SCOPES.calendar)) {
      result.eventsSynced = await syncCalendar(env, token, userId, householdId, prefs)
      await env.DB.prepare(`UPDATE user_prefs SET last_calendar_sync_at = datetime('now') WHERE user_id = ?`).bind(userId).run()
    }
  } catch (e) {
    error = e instanceof GoogleAuthError ? 'google_reconnect' : 'sync_failed'
    result.ok = false
    result.errors.push(error)
    console.error('sync failed', userId, e)
  }
  await env.DB.batch([
    env.DB.prepare(`UPDATE sync_runs SET finished_at = datetime('now'), status = ?, bills_added = ?, events_synced = ?, error = ? WHERE id = ?`)
      .bind(error ? 'error' : 'ok', result.billsAdded, result.eventsSynced, error, runId),
    env.DB.prepare('UPDATE user_prefs SET last_sync_error = ? WHERE user_id = ?').bind(error, userId),
  ])
  return result
}

/** Syncs every member of a household, each in its own invocation through the SELF binding. */
export async function syncHousehold(env: Env, householdId: string, reason: string): Promise<SyncResult> {
  const members = await env.DB.prepare('SELECT user_id FROM members WHERE household_id = ?').bind(householdId).all<{ user_id: string }>()
  const results = await Promise.all(
    members.results.map(async (m) => {
      try {
        const res = await env.SELF.fetch(`${env.APP_URL}/api/internal/sync-user`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-internal-secret': env.INTERNAL_SECRET },
          body: JSON.stringify({ userId: m.user_id, householdId, reason }),
        })
        return (await res.json()) as SyncResult
      } catch {
        return { ok: false, billsAdded: 0, eventsSynced: 0, errors: ['sync_failed'], lastSyncAt: null } satisfies SyncResult
      }
    }),
  )
  await reconcileHousehold(env, householdId)
  const tz = await env.DB.prepare('SELECT timezone FROM households WHERE id = ?').bind(householdId).first<{ timezone: string }>()
  await endStaleFixed(env, householdId, todayIn(tz?.timezone ?? 'Asia/Jerusalem'))
  await advanceDueDates(env, householdId)
  // Only a sync that actually ran counts, so connecting Google later still syncs right away
  if (results.some((r) => !r.skipped)) await env.DB.prepare(`UPDATE households SET last_sync_at = datetime('now') WHERE id = ?`).bind(householdId).run()
  const row = await env.DB.prepare('SELECT last_sync_at FROM households WHERE id = ?').bind(householdId).first<{ last_sync_at: string }>()
  return {
    ok: results.every((r) => r.ok),
    billsAdded: results.reduce((s, r) => s + r.billsAdded, 0),
    eventsSynced: results.reduce((s, r) => s + r.eventsSynced, 0),
    errors: [...new Set(results.flatMap((r) => r.errors))],
    lastSyncAt: row?.last_sync_at ?? null,
  }
}

/** Housekeeping that runs with every sync: autopay bills past their date count as paid. */
async function advanceDueDates(env: Env, householdId: string): Promise<void> {
  const tz = (await env.DB.prepare('SELECT timezone FROM households WHERE id = ?').bind(householdId).first<{ timezone: string }>())?.timezone ?? 'Asia/Jerusalem'
  const today = todayIn(tz)
  await env.DB.prepare(
    `UPDATE bills SET status = 'paid', paid_at = COALESCE(due_date, issue_date), updated_at = datetime('now')
     WHERE household_id = ? AND status = 'autopay' AND COALESCE(due_date, ?) <= ?`,
  )
    .bind(householdId, addDays(today, -1), today)
    .run()
}
