// Google OAuth, Gmail and Calendar, over plain fetch.

import type { Env } from '../env'
import { decrypt, encrypt } from './crypto'

export const SCOPES = {
  login: ['openid', 'email', 'profile'],
  gmail: 'https://www.googleapis.com/auth/gmail.readonly',
  calendar: 'https://www.googleapis.com/auth/calendar.readonly',
}

export function authUrl(env: Env, opts: { state: string; challenge: string; scopes: string[]; consent: boolean; loginHint?: string }): string {
  const p = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: `${env.APP_URL}/api/auth/callback`,
    response_type: 'code',
    scope: opts.scopes.join(' '),
    state: opts.state,
    code_challenge: opts.challenge,
    code_challenge_method: 'S256',
    include_granted_scopes: 'true',
    access_type: 'offline',
  })
  if (opts.consent) p.set('prompt', 'consent')
  else p.set('prompt', 'select_account')
  if (opts.loginHint) p.set('login_hint', opts.loginHint)
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`
}

export interface TokenResponse {
  access_token: string
  expires_in: number
  refresh_token?: string
  scope: string
  id_token?: string
}

export async function exchangeCode(env: Env, code: string, verifier: string): Promise<TokenResponse> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${env.APP_URL}/api/auth/callback`,
      grant_type: 'authorization_code',
      code_verifier: verifier,
    }),
  })
  if (!res.ok) throw new Error(`token exchange failed: ${res.status}`)
  return res.json()
}

export async function fetchProfile(accessToken: string): Promise<{ sub: string; email: string; name: string; picture?: string; email_verified?: boolean }> {
  const res = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { authorization: `Bearer ${accessToken}` } })
  if (!res.ok) throw new Error(`userinfo failed: ${res.status}`)
  return res.json()
}

export async function saveTokens(env: Env, userId: string, t: TokenResponse): Promise<void> {
  const access = await encrypt(t.access_token, env.TOKEN_KEY)
  const refresh = t.refresh_token ? await encrypt(t.refresh_token, env.TOKEN_KEY) : null
  const expires = Date.now() + (t.expires_in - 60) * 1000
  await env.DB.prepare(
    `INSERT INTO google_tokens (user_id, refresh_token_enc, access_token_enc, access_expires_at, scopes, updated_at)
     VALUES (?1, ?2, ?3, ?4, ?5, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET
       refresh_token_enc = COALESCE(?2, refresh_token_enc),
       access_token_enc = ?3, access_expires_at = ?4, scopes = ?5, updated_at = datetime('now')`,
  )
    .bind(userId, refresh, access, expires, t.scope)
    .run()
}

export class GoogleAuthError extends Error {}

/** A valid access token for the user, refreshing it when needed. */
export async function accessTokenFor(env: Env, userId: string): Promise<{ token: string; scopes: string[] }> {
  const row = await env.DB.prepare('SELECT * FROM google_tokens WHERE user_id = ?').bind(userId).first<{
    refresh_token_enc: string | null
    access_token_enc: string | null
    access_expires_at: number | null
    scopes: string
  }>()
  if (!row) throw new GoogleAuthError('not connected')
  const scopes = row.scopes.split(' ')
  if (row.access_token_enc && row.access_expires_at && row.access_expires_at > Date.now()) {
    return { token: await decrypt(row.access_token_enc, env.TOKEN_KEY), scopes }
  }
  if (!row.refresh_token_enc) throw new GoogleAuthError('no refresh token')
  const refresh = await decrypt(row.refresh_token_enc, env.TOKEN_KEY)
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, refresh_token: refresh, grant_type: 'refresh_token' }),
  })
  if (!res.ok) {
    if (res.status === 400 || res.status === 401) {
      // Revoked or expired: forget the tokens so the user is asked to connect again
      await env.DB.prepare('UPDATE google_tokens SET refresh_token_enc = NULL, access_token_enc = NULL WHERE user_id = ?').bind(userId).run()
      throw new GoogleAuthError('refresh revoked')
    }
    throw new Error(`refresh failed: ${res.status}`)
  }
  const t = (await res.json()) as TokenResponse
  await saveTokens(env, userId, t)
  return { token: t.access_token, scopes: t.scope.split(' ') }
}

export async function revoke(env: Env, userId: string): Promise<void> {
  const row = await env.DB.prepare('SELECT refresh_token_enc, access_token_enc FROM google_tokens WHERE user_id = ?').bind(userId).first<{ refresh_token_enc: string | null; access_token_enc: string | null }>()
  const blob = row?.refresh_token_enc ?? row?.access_token_enc
  if (!blob) return
  try {
    const token = await decrypt(blob, env.TOKEN_KEY)
    await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token }) })
  } catch {
    // Revoking is best effort; the tokens are deleted either way
  }
}

async function gapi<T>(token: string, url: string): Promise<T> {
  const res = await fetch(url, { headers: { authorization: `Bearer ${token}` } })
  if (res.status === 401 || res.status === 403) throw new GoogleAuthError(`google ${res.status}`)
  if (!res.ok) throw new Error(`google api ${res.status}`)
  return res.json() as Promise<T>
}

// ---------- Gmail ----------

interface GmailPart {
  mimeType: string
  filename?: string
  headers?: { name: string; value: string }[]
  body?: { data?: string; size: number; attachmentId?: string }
  parts?: GmailPart[]
}

export interface GmailMessage {
  id: string
  internalDate: string
  labelIds?: string[]
  payload: GmailPart
}

export async function gmailSearch(token: string, q: string, max = 60): Promise<string[]> {
  const ids: string[] = []
  let page: string | undefined
  do {
    const p = new URLSearchParams({ q, maxResults: String(Math.min(100, max - ids.length)) })
    if (page) p.set('pageToken', page)
    const res = await gapi<{ messages?: { id: string }[]; nextPageToken?: string }>(token, `https://gmail.googleapis.com/gmail/v1/users/me/messages?${p}`)
    ids.push(...(res.messages ?? []).map((m) => m.id))
    page = res.nextPageToken
  } while (page && ids.length < max)
  return ids
}

export async function gmailLabels(token: string): Promise<{ id: string; name: string; type: string }[]> {
  const res = await gapi<{ labels?: { id: string; name: string; type: string }[] }>(token, 'https://gmail.googleapis.com/gmail/v1/users/me/labels')
  return res.labels ?? []
}

export async function gmailGet(token: string, id: string): Promise<GmailMessage> {
  return gapi<GmailMessage>(token, `https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=full`)
}

function decodeBody(data: string): string {
  const bin = atob(data.replace(/-/g, '+').replace(/_/g, '/'))
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
  return new TextDecoder('utf-8').decode(bytes)
}

export function messageParts(msg: GmailMessage): { from: string; subject: string; plain: string; html: string; pdfId: string | null } {
  const headers = msg.payload.headers ?? []
  const h = (n: string) => headers.find((x) => x.name.toLowerCase() === n)?.value ?? ''
  let plain = ''
  let html = ''
  let pdfId: string | null = null
  const walk = (p: GmailPart) => {
    const body = p.body as { attachmentId?: string } | undefined
    if (!pdfId && body?.attachmentId && (p.mimeType === 'application/pdf' || /\.pdf$/i.test(p.filename ?? ''))) pdfId = body.attachmentId
    if (p.body?.data && !p.filename) {
      if (p.mimeType === 'text/plain') plain += decodeBody(p.body.data) + '\n'
      else if (p.mimeType === 'text/html') html += decodeBody(p.body.data) + '\n'
    }
    p.parts?.forEach(walk)
  }
  walk(msg.payload)
  return { from: h('from'), subject: h('subject'), plain, html, pdfId }
}

// ---------- Calendar ----------

export interface GCalendar {
  id: string
  summary: string
  primary?: boolean
  backgroundColor?: string
  accessRole: string
}

export async function calendarList(token: string): Promise<GCalendar[]> {
  const res = await gapi<{ items: GCalendar[] }>(token, 'https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=reader')
  return res.items ?? []
}

export interface GEvent {
  id: string
  status: string
  summary?: string
  location?: string
  description?: string
  visibility?: string
  transparency?: string
  start: { date?: string; dateTime?: string }
  end: { date?: string; dateTime?: string }
}

export async function calendarEvents(token: string, calendarId: string, timeMin: string, timeMax: string): Promise<GEvent[]> {
  const p = new URLSearchParams({ timeMin, timeMax, singleEvents: 'true', orderBy: 'startTime', maxResults: '250' })
  const res = await gapi<{ items: GEvent[] }>(token, `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?${p}`)
  return res.items ?? []
}

/** The bytes of a Gmail attachment. */
export async function gmailAttachment(token: string, messageId: string, attachmentId: string): Promise<Uint8Array> {
  const res = await gapi<{ data: string }>(token, `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/attachments/${attachmentId}`)
  const bin = atob(res.data.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}
