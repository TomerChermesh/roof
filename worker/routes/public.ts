import { Hono } from 'hono'
import type { AppEnv } from '../env'
import { newId, safeEqual, sha256 } from '../lib/crypto'
import { syncUser } from '../lib/sync'

export const publicApi = new Hono<AppEnv>()

/** Fixed-window rate limit kept in D1. The key is hashed, so no IP is stored. */
async function limited(db: D1Database, key: string, max: number, windowSec: number): Promise<boolean> {
  const now = Math.floor(Date.now() / 1000)
  const k = await sha256(key)
  const row = await db.prepare('SELECT count, window_start FROM rate_limits WHERE key = ?').bind(k).first<{ count: number; window_start: number }>()
  if (!row || now - row.window_start > windowSec) {
    await db.prepare('INSERT INTO rate_limits (key, count, window_start) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = 1, window_start = ?').bind(k, now, now).run()
    return false
  }
  if (row.count >= max) return true
  await db.prepare('UPDATE rate_limits SET count = count + 1 WHERE key = ?').bind(k).run()
  return false
}

publicApi.post('/feedback', async (c) => {
  if (c.req.header('x-roof') !== '1') return c.json({ error: 'forbidden' }, 403)
  const ip = c.req.header('cf-connecting-ip') ?? 'unknown'
  if (await limited(c.env.DB, `feedback:${ip}`, 5, 3600)) return c.json({ error: 'rate_limited' }, 429)
  const body = (await c.req.json().catch(() => null)) as { rating?: unknown; message?: unknown; page?: unknown; lang?: unknown } | null
  const rating = typeof body?.rating === 'number' && Number.isInteger(body.rating) && body.rating >= 1 && body.rating <= 5 ? body.rating : null
  const message = typeof body?.message === 'string' ? body.message.trim().slice(0, 2000) : ''
  if (!rating && !message) return c.json({ error: 'invalid' }, 400)
  const page = typeof body?.page === 'string' ? body.page.slice(0, 80) : null
  const lang = body?.lang === 'en' ? 'en' : 'he'
  await c.env.DB.prepare('INSERT INTO feedback (id, rating, message, page, lang) VALUES (?, ?, ?, ?, ?)').bind(newId(), rating, message || null, page, lang).run()

  // Also into the shared feedback store the admin site reads. Keys count down from the year 3000,
  // so a listing comes back newest first. No names, emails or user ids, like the D1 copy.
  if (c.env.FEEDBACK_KV) {
    const key = `fb:${String(Date.UTC(3000, 0, 1) - Date.now()).padStart(14, '0')}:${newId().slice(0, 8)}`
    const note = { app: 'roof', message: [rating ? '★'.repeat(rating) : '', message].filter(Boolean).join(' · '), page: page ?? '/', at: new Date().toISOString() }
    c.executionCtx.waitUntil(c.env.FEEDBACK_KV.put(key, JSON.stringify(note)).catch((e) => console.error('feedback kv failed', e)))
  }

  if (c.env.FEEDBACK_EMAIL && c.env.FEEDBACK_TO) {
    try {
      const { EmailMessage } = await import('cloudflare:email')
      const text = `Rating: ${rating ?? '-'}\nPage: ${page ?? '-'}\nLanguage: ${lang}\n\n${message}`
      const from = `feedback@${new URL(c.env.APP_URL).hostname.split('.').slice(-2).join('.')}`
      const raw = [`From: Roof <${from}>`, `To: ${c.env.FEEDBACK_TO}`, 'Subject: Roof feedback', 'Content-Type: text/plain; charset=utf-8', '', text].join('\r\n')
      await c.env.FEEDBACK_EMAIL.send(new EmailMessage(from, c.env.FEEDBACK_TO, raw))
    } catch (e) {
      console.error('feedback email failed', e)
    }
  }
  return c.json({ ok: true })
})

publicApi.post('/internal/sync-user', async (c) => {
  const secret = c.req.header('x-internal-secret') ?? ''
  if (!c.env.INTERNAL_SECRET || !safeEqual(secret, c.env.INTERNAL_SECRET)) return c.json({ error: 'forbidden' }, 403)
  const { userId, householdId, reason, depth = 0 } = (await c.req.json()) as { userId: string; householdId: string; reason: string; depth?: number }
  const member = await c.env.DB.prepare('SELECT 1 FROM members WHERE user_id = ? AND household_id = ?').bind(userId, householdId).first()
  if (!member) return c.json({ error: 'not_member' }, 404)
  const result = await syncUser(c.env, userId, householdId, depth ? 'backfill' : reason, { calendar: depth === 0 })
  // A long mailbox is read in rounds, each in its own invocation, so none runs out of requests
  if (result.ok && (result.remaining ?? 0) > 0 && depth < 20) {
    c.executionCtx.waitUntil(
      c.env.SELF.fetch(`${c.env.APP_URL}/api/internal/sync-user`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-internal-secret': c.env.INTERNAL_SECRET },
        body: JSON.stringify({ userId, householdId, reason, depth: depth + 1 }),
      }).then(() => undefined),
    )
  }
  return c.json(result)
})
