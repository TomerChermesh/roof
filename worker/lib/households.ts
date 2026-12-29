import type { Env } from '../env'
import { newId, randomToken, sha256 } from './crypto'
import { revoke } from './google'

const MEMBER_COLORS = ['pine', 'apricot', 'water', 'arnona', 'phone', 'internet']
const INVITE_DAYS = 7

export async function inviteHash(token: string): Promise<string> {
  return sha256(`invite:${token}`)
}

export async function createHousehold(env: Env, userId: string, name: string): Promise<string> {
  const id = newId()
  await env.DB.batch([
    env.DB.prepare('INSERT INTO households (id, name) VALUES (?, ?)').bind(id, name),
    env.DB.prepare(`INSERT INTO members (household_id, user_id, role, color) VALUES (?, ?, 'owner', 'pine')`).bind(id, userId),
  ])
  return id
}

export async function createInvite(env: Env, householdId: string, userId: string): Promise<{ token: string; expiresAt: number }> {
  const token = randomToken(24)
  const expiresAt = Date.now() + INVITE_DAYS * 86400000
  await env.DB.prepare('INSERT INTO invites (token_hash, household_id, created_by, expires_at) VALUES (?, ?, ?, ?)').bind(await inviteHash(token), householdId, userId, expiresAt).run()
  return { token, expiresAt }
}

export async function joinWithInvite(env: Env, userId: string, token: string): Promise<{ ok: true; householdId: string } | { ok: false; error: string }> {
  const inv = await env.DB.prepare('SELECT household_id, expires_at, used_by FROM invites WHERE token_hash = ?').bind(await inviteHash(token)).first<{ household_id: string; expires_at: number; used_by: string | null }>()
  if (!inv || inv.expires_at < Date.now()) return { ok: false, error: 'invite_invalid' }
  if (inv.used_by && inv.used_by !== userId) return { ok: false, error: 'invite_used' }
  const current = await env.DB.prepare('SELECT household_id FROM members WHERE user_id = ?').bind(userId).first<{ household_id: string }>()
  if (current?.household_id === inv.household_id) return { ok: true, householdId: inv.household_id }
  if (current) return { ok: false, error: 'already_member' }
  const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM members WHERE household_id = ?').bind(inv.household_id).first<{ n: number }>()
  if ((count?.n ?? 0) >= 12) return { ok: false, error: 'household_full' }
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO members (household_id, user_id, role, color) VALUES (?, ?, 'member', ?)`).bind(inv.household_id, userId, MEMBER_COLORS[(count?.n ?? 0) % MEMBER_COLORS.length]),
    env.DB.prepare(`UPDATE invites SET used_by = ?, used_at = datetime('now') WHERE token_hash = ?`).bind(userId, await inviteHash(token)),
  ])
  return { ok: true, householdId: inv.household_id }
}

/** Removes a member's synced Google events, since they came from their private calendar. */
export async function leaveHousehold(env: Env, userId: string, householdId: string): Promise<void> {
  const others = await env.DB.prepare('SELECT user_id, role FROM members WHERE household_id = ? AND user_id != ? ORDER BY joined_at').bind(householdId, userId).all<{ user_id: string; role: string }>()
  const stmts = [
    env.DB.prepare(`DELETE FROM events WHERE household_id = ? AND owner_id = ? AND source = 'google'`).bind(householdId, userId),
    env.DB.prepare('DELETE FROM members WHERE household_id = ? AND user_id = ?').bind(householdId, userId),
  ]
  if (others.results.length === 0) {
    // Last one out: the household and all its data go with them
    stmts.push(env.DB.prepare('DELETE FROM households WHERE id = ?').bind(householdId))
  } else if (!others.results.some((m) => m.role === 'owner')) {
    stmts.push(env.DB.prepare(`UPDATE members SET role = 'owner' WHERE household_id = ? AND user_id = ?`).bind(householdId, others.results[0].user_id))
  }
  await env.DB.batch(stmts)
}

export async function deleteAccount(env: Env, userId: string): Promise<void> {
  const m = await env.DB.prepare('SELECT household_id FROM members WHERE user_id = ?').bind(userId).first<{ household_id: string }>()
  if (m) await leaveHousehold(env, userId, m.household_id)
  await revoke(env, userId)
  // Sessions, tokens and prefs go with the user through ON DELETE CASCADE
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId),
    env.DB.prepare('DELETE FROM google_tokens WHERE user_id = ?').bind(userId),
    env.DB.prepare('DELETE FROM user_prefs WHERE user_id = ?').bind(userId),
    env.DB.prepare('DELETE FROM users WHERE id = ?').bind(userId),
  ])
}
