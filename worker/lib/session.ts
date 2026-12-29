import type { Context, MiddlewareHandler } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import type { AppEnv, Env, SessionUser } from '../env'
import { randomToken, sha256 } from './crypto'

export const SESSION_COOKIE = '__Host-roof'
const SESSION_DAYS = 60

export async function createSession(c: Context<AppEnv>, userId: string): Promise<void> {
  const token = randomToken(32)
  const expires = Date.now() + SESSION_DAYS * 86400000
  await c.env.DB.prepare('INSERT INTO sessions (id_hash, user_id, expires_at) VALUES (?, ?, ?)').bind(await sha256(token), userId, expires).run()
  setCookie(c, SESSION_COOKIE, token, { path: '/', httpOnly: true, secure: true, sameSite: 'Lax', maxAge: SESSION_DAYS * 86400 })
}

export async function destroySession(c: Context<AppEnv>): Promise<void> {
  const token = getCookie(c, SESSION_COOKIE)
  if (token) await c.env.DB.prepare('DELETE FROM sessions WHERE id_hash = ?').bind(await sha256(token)).run()
  deleteCookie(c, SESSION_COOKIE, { path: '/', secure: true })
}

export async function loadUser(env: Env, token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null
  const row = await env.DB.prepare(
    `SELECT u.id, u.name, u.email, u.picture, m.household_id, m.role, s.expires_at
     FROM sessions s JOIN users u ON u.id = s.user_id LEFT JOIN members m ON m.user_id = u.id
     WHERE s.id_hash = ?`,
  )
    .bind(await sha256(token))
    .first<{ id: string; name: string; email: string; picture: string | null; household_id: string | null; role: 'owner' | 'member' | null; expires_at: number }>()
  if (!row || row.expires_at < Date.now()) return null
  return { id: row.id, name: row.name, email: row.email, picture: row.picture, householdId: row.household_id, role: row.role }
}

/** Requires a signed-in user. Mutating requests must also come from our own origin. */
export const requireUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
    const origin = c.req.header('origin')
    if (c.req.header('x-roof') !== '1' || (origin && origin !== new URL(c.env.APP_URL).origin && !isLocal(origin))) {
      return c.json({ error: 'forbidden' }, 403)
    }
  }
  const user = await loadUser(c.env, getCookie(c, SESSION_COOKIE))
  if (!user) return c.json({ error: 'unauthorized' }, 401)
  c.set('user', user)
  await next()
}

export const requireHousehold: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!c.get('user').householdId) return c.json({ error: 'no_household' }, 409)
  await next()
}

export function isLocal(origin: string): boolean {
  try {
    const h = new URL(origin).hostname
    return h === 'localhost' || h === '127.0.0.1'
  } catch {
    return false
  }
}
