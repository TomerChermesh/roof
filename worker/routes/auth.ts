import { Hono } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import type { AppEnv } from '../env'
import { b64url, newId, randomToken } from '../lib/crypto'
import { authUrl, exchangeCode, fetchProfile, saveTokens, SCOPES } from '../lib/google'
import { joinWithInvite } from '../lib/households'
import { seedDemo } from '../lib/demo'
import { createSession, destroySession, isLocal, loadUser, requireUser, SESSION_COOKIE } from '../lib/session'

const OAUTH_COOKIE = '__Host-roof-oauth'

interface OAuthState {
  state: string
  verifier: string
  mode: 'login' | 'connect'
  invite?: string
  want?: ('gmail' | 'calendar')[]
}

async function challengeFor(verifier: string): Promise<string> {
  return b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)))
}

function inviteToken(raw: string | undefined): string | undefined {
  return raw && /^[A-Za-z0-9_-]{20,64}$/.test(raw) ? raw : undefined
}

export const auth = new Hono<AppEnv>()

auth.get('/login', async (c) => {
  const s: OAuthState = { state: randomToken(16), verifier: randomToken(48), mode: 'login', invite: inviteToken(c.req.query('invite')) }
  setCookie(c, OAUTH_COOKIE, btoa(JSON.stringify(s)), { path: '/', httpOnly: true, secure: true, sameSite: 'Lax', maxAge: 600 })
  return c.redirect(authUrl(c.env, { state: s.state, challenge: await challengeFor(s.verifier), scopes: SCOPES.login, consent: false }))
})

auth.get('/connect', requireUser, async (c) => {
  const want = (c.req.query('what') ?? 'gmail,calendar').split(',').filter((w): w is 'gmail' | 'calendar' => w === 'gmail' || w === 'calendar')
  if (want.length === 0) return c.redirect('/more/settings')
  const s: OAuthState = { state: randomToken(16), verifier: randomToken(48), mode: 'connect', want }
  setCookie(c, OAUTH_COOKIE, btoa(JSON.stringify(s)), { path: '/', httpOnly: true, secure: true, sameSite: 'Lax', maxAge: 600 })
  const scopes = [...SCOPES.login, ...want.map((w) => SCOPES[w])]
  return c.redirect(authUrl(c.env, { state: s.state, challenge: await challengeFor(s.verifier), scopes, consent: true, loginHint: c.get('user').email }))
})

auth.get('/callback', async (c) => {
  const raw = getCookie(c, OAUTH_COOKIE)
  deleteCookie(c, OAUTH_COOKIE, { path: '/', secure: true })
  if (c.req.query('error')) return c.redirect('/login?error=denied')
  let s: OAuthState
  try {
    s = JSON.parse(atob(raw ?? ''))
  } catch {
    return c.redirect('/login?error=state')
  }
  const code = c.req.query('code')
  if (!code || c.req.query('state') !== s.state) return c.redirect('/login?error=state')

  const tokens = await exchangeCode(c.env, code, s.verifier)
  const profile = await fetchProfile(tokens.access_token)
  if (!profile.email_verified) return c.redirect('/login?error=email')

  const existing = await c.env.DB.prepare('SELECT id FROM users WHERE google_sub = ?').bind(profile.sub).first<{ id: string }>()
  const userId = existing?.id ?? newId()

  if (s.mode === 'connect') {
    // Connecting must happen with the same Google account that's signed in
    const current = await loadUser(c.env, getCookie(c, SESSION_COOKIE))
    if (!current || current.id !== existing?.id) return c.redirect('/more/settings?error=account')
  }

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO users (id, google_sub, email, name, picture) VALUES (?1, ?2, ?3, ?4, ?5)
       ON CONFLICT(google_sub) DO UPDATE SET email = ?3, name = ?4, picture = ?5`,
    ).bind(userId, profile.sub, profile.email, profile.name || profile.email, profile.picture ?? null),
    c.env.DB.prepare('INSERT OR IGNORE INTO user_prefs (user_id) VALUES (?)').bind(userId),
  ])
  await saveTokens(c.env, userId, tokens)

  if (s.mode === 'connect') {
    const granted = tokens.scope.split(' ')
    const gmail = s.want?.includes('gmail') && granted.includes(SCOPES.gmail)
    const calendar = s.want?.includes('calendar') && granted.includes(SCOPES.calendar)
    await c.env.DB.prepare(
      `UPDATE user_prefs SET gmail_enabled = CASE WHEN ?2 THEN 1 ELSE gmail_enabled END,
         calendar_enabled = CASE WHEN ?3 THEN 1 ELSE calendar_enabled END, last_sync_error = NULL WHERE user_id = ?1`,
    )
      .bind(userId, gmail ? 1 : 0, calendar ? 1 : 0)
      .run()
    // Let the next sync run right away instead of waiting out the usual gap
    await c.env.DB.prepare('UPDATE households SET last_sync_at = NULL WHERE id = (SELECT household_id FROM members WHERE user_id = ?)').bind(userId).run()
    return c.redirect(`/more/settings?connected=${gmail || calendar ? '1' : '0'}`)
  }

  await createSession(c, userId)
  if (s.invite) {
    const joined = await joinWithInvite(c.env, userId, s.invite)
    if (!joined.ok) return c.redirect(`/welcome?error=${joined.error}`)
  }
  const member = await c.env.DB.prepare('SELECT 1 FROM members WHERE user_id = ?').bind(userId).first()
  return c.redirect(member ? '/' : '/welcome')
})

auth.post('/logout', requireUser, async (c) => {
  await destroySession(c)
  return c.json({ ok: true })
})

// Local development only: sign in as a demo user with sample data, no Google needed.
auth.get('/dev', async (c) => {
  const url = new URL(c.req.url)
  if (c.env.DEV_LOGIN !== 'true' || !isLocal(url.origin)) return c.notFound()
  const userId = await seedDemo(c.env)
  await createSession(c, userId)
  return c.redirect('/')
})
