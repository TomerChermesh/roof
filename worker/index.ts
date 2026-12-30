import { Hono } from 'hono'
import { hourIn } from '../shared/dates'
import type { AppEnv, Env } from './env'
import { syncHousehold } from './lib/sync'
import { api } from './routes/api'
import { auth } from './routes/auth'
import { publicApi } from './routes/public'

const app = new Hono<AppEnv>()

const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Cache-Control': 'no-store',
}

app.use('/api/*', async (c, next) => {
  await next()
  const pdf = c.res.headers.get('content-type') === 'application/pdf'
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
    // The browser's PDF viewer can't open a document served under default-src 'none'
    if (pdf && k === 'Content-Security-Policy') continue
    c.res.headers.set(k, v)
  }
})

app.route('/api/auth', auth)
app.route('/api', publicApi)
app.route('/api', api)
app.all('/api/*', (c) => c.json({ error: 'not_found' }, 404))

export default {
  fetch: app.fetch,

  /** Hourly: sync every household whose daily sync hour (in its own time zone) is now. */
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    const rows = await env.DB.prepare('SELECT id, sync_hour, timezone, last_sync_at FROM households').all<{ id: string; sync_hour: number; timezone: string; last_sync_at: string | null }>()
    const due = rows.results.filter((h) => {
      const recent = h.last_sync_at && Date.now() - Date.parse(h.last_sync_at + 'Z') < 50 * 60_000
      return hourIn(h.timezone) === h.sync_hour && !recent
    })
    // A mailbox still being read (first sync, long history) carries on every hour until done
    const backlog = await env.DB.prepare(
      'SELECT DISTINCT m.household_id AS id FROM user_prefs p JOIN members m ON m.user_id = p.user_id WHERE p.gmail_backlog = 1',
    ).all<{ id: string }>()
    const ids = new Set([...due.map((h) => h.id), ...backlog.results.map((r) => r.id)])
    ctx.waitUntil(Promise.allSettled([...ids].map((id) => syncHousehold(env, id, due.some((h) => h.id === id) ? 'daily' : 'backfill'))))
  },
} satisfies ExportedHandler<Env>
