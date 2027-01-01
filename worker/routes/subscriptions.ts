// Subscriptions: the list, and "still using it" for a long-running one.

import { Hono } from 'hono'
import type { AppEnv } from '../env'
import { buildSubscriptions } from '../lib/subscriptions'
import { requireHousehold } from '../lib/session'

export const subscriptions = new Hono<AppEnv>()
subscriptions.use('*', requireHousehold)

subscriptions.get('/', async (c) => c.json(await buildSubscriptions(c.env, c.get('user').householdId as string)))

subscriptions.post('/keep', async (c) => {
  const b = (await c.req.json().catch(() => ({}))) as { key?: unknown }
  if (typeof b.key !== 'string' || !b.key || b.key.length > 200) return c.json({ error: 'invalid' }, 400)
  await c.env.DB.prepare(
    `INSERT INTO subscription_reviews (household_id, sub_key) VALUES (?, ?) ON CONFLICT (household_id, sub_key) DO UPDATE SET kept_at = datetime('now')`,
  ).bind(c.get('user').householdId as string, b.key).run()
  return c.json({ ok: true })
})
