// The house card: one info row per household, and lists of contacts, numbers and appliances.

import { Hono, type Context } from 'hono'
import type { ContactRole, HouseAppliance, HouseCard, HouseContact, HouseInfo, HouseNumber } from '../../shared/types'
import type { AppEnv } from '../env'
import { decrypt, encrypt, newId } from '../lib/crypto'
import { requireHousehold } from '../lib/session'

export const house = new Hono<AppEnv>()
house.use('*', requireHousehold)

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>
const hid = (c: Context<AppEnv>) => c.get('user').householdId as string
const ROLES: ContactRole[] = ['landlord', 'committee', 'plumber', 'electrician', 'locksmith', 'handyman', 'emergency', 'other']
const text = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)
const date = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)

// Account numbers that show up in bill subjects: offered as one tap to add
const NUMBER_PATTERNS: { label: string; re: RegExp; category?: string }[] = [
  { label: 'חשבון חוזה בחברת החשמל', re: /חוזה\s*(?:מספר)?\s*:?\s*(\d{6,10})/, category: 'electricity' },
  { label: 'מספר נכס בארנונה', re: /נכס\s*(?:מספר)?\s*:?\s*(\d{6,12})/, category: 'arnona' },
  { label: 'מספר משלם בארנונה', re: /משלם\s*(?:מספר)?\s*:?\s*(\d{5,10})/, category: 'arnona' },
  { label: 'מספר צרכן במים', re: /צרכן\s*(?:מספר)?\s*:?\s*(\d{5,10})/, category: 'water' },
]

const decryptOr = async (blob: string | null, key: string) => {
  if (!blob) return null
  try {
    return await decrypt(blob, key)
  } catch {
    return null
  }
}

house.get('/', async (c) => {
  const id = hid(c)
  const [info, contacts, numbers, appliances, bills] = await c.env.DB.batch([
    c.env.DB.prepare('SELECT * FROM house_info WHERE household_id = ?').bind(id),
    c.env.DB.prepare('SELECT * FROM house_contacts WHERE household_id = ? ORDER BY created_at').bind(id),
    c.env.DB.prepare('SELECT * FROM house_numbers WHERE household_id = ? ORDER BY created_at').bind(id),
    c.env.DB.prepare('SELECT * FROM house_appliances WHERE household_id = ? ORDER BY created_at').bind(id),
    c.env.DB.prepare(`SELECT title, category FROM bills WHERE household_id = ? AND title IS NOT NULL AND issue_date >= date('now', '-18 months') ORDER BY issue_date DESC LIMIT 300`).bind(id),
  ])
  const row = info.results[0] as Record<string, string | null> | undefined
  const nums = (numbers.results as Row[]).map((r): HouseNumber => ({ id: r.id, label: r.label, value: r.value }))
  const have = new Set(nums.map((n) => n.value))
  const suggestions: HouseCard['suggestions'] = []
  for (const b of bills.results as { title: string; category: string }[]) {
    for (const p of NUMBER_PATTERNS) {
      if (p.category && p.category !== b.category) continue
      const m = b.title.match(p.re)
      if (m && !have.has(m[1]) && !suggestions.some((s) => s.value === m[1])) suggestions.push({ label: p.label, value: m[1] })
    }
  }
  const card: HouseCard = {
    info: {
      wifiName: row?.wifi_name ?? null,
      wifiPassword: await decryptOr(row?.wifi_password_enc ?? null, c.env.TOKEN_KEY),
      address: row?.address ?? null,
      gateCode: await decryptOr(row?.gate_code_enc ?? null, c.env.TOKEN_KEY),
      parking: row?.parking ?? null,
      notes: row?.notes ?? null,
    },
    contacts: (contacts.results as Row[]).map((r): HouseContact => ({ id: r.id, role: r.role as ContactRole, name: r.name, phone: r.phone, note: r.note })),
    numbers: nums,
    appliances: (appliances.results as Row[]).map((r): HouseAppliance => ({ id: r.id, name: r.name, model: r.model, boughtOn: r.bought_on, warrantyUntil: r.warranty_until, note: r.note })),
    suggestions: suggestions.slice(0, 4),
  }
  return c.json(card)
})

house.put('/info', async (c) => {
  const b = (await c.req.json().catch(() => ({}))) as Partial<Record<keyof HouseInfo, unknown>>
  const pw = text(b.wifiPassword, 120)
  const gate = text(b.gateCode, 60)
  await c.env.DB.prepare(
    `INSERT INTO house_info (household_id, wifi_name, wifi_password_enc, address, gate_code_enc, parking, notes, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT (household_id) DO UPDATE SET wifi_name = excluded.wifi_name, wifi_password_enc = excluded.wifi_password_enc, address = excluded.address,
       gate_code_enc = excluded.gate_code_enc, parking = excluded.parking, notes = excluded.notes, updated_at = excluded.updated_at`,
  )
    .bind(hid(c), text(b.wifiName, 80), pw ? await encrypt(pw, c.env.TOKEN_KEY) : null, text(b.address, 200), gate ? await encrypt(gate, c.env.TOKEN_KEY) : null, text(b.parking, 200), text(b.notes, 1000))
    .run()
  return c.json({ ok: true })
})

// Lists: contacts, numbers and appliances share one shape of create, update and delete
const LISTS = {
  contacts: {
    table: 'house_contacts',
    read: (b: Record<string, unknown>) => {
      const name = text(b.name, 80)
      if (!name) return null
      return { role: ROLES.includes(b.role as ContactRole) ? (b.role as string) : 'other', name, phone: text(b.phone, 30), note: text(b.note, 200) }
    },
  },
  numbers: {
    table: 'house_numbers',
    read: (b: Record<string, unknown>) => {
      const label = text(b.label, 80)
      const value = text(b.value, 80)
      return label && value ? { label, value } : null
    },
  },
  appliances: {
    table: 'house_appliances',
    read: (b: Record<string, unknown>) => {
      const name = text(b.name, 80)
      if (!name) return null
      return { name, model: text(b.model, 80), bought_on: date(b.boughtOn), warranty_until: date(b.warrantyUntil), note: text(b.note, 300) }
    },
  },
} as const

for (const [path, spec] of Object.entries(LISTS)) {
  house.post(`/${path}`, async (c) => {
    const data = spec.read((await c.req.json().catch(() => ({}))) as Record<string, unknown>)
    if (!data) return c.json({ error: 'invalid' }, 400)
    const cols = Object.keys(data)
    await c.env.DB.prepare(`INSERT INTO ${spec.table} (id, household_id, ${cols.join(', ')}) VALUES (?, ?, ${cols.map(() => '?').join(', ')})`).bind(newId(), hid(c), ...Object.values(data)).run()
    return c.json({ ok: true }, 201)
  })
  house.put(`/${path}/:id`, async (c) => {
    const data = spec.read((await c.req.json().catch(() => ({}))) as Record<string, unknown>)
    if (!data) return c.json({ error: 'invalid' }, 400)
    const cols = Object.keys(data)
    await c.env.DB.prepare(`UPDATE ${spec.table} SET ${cols.map((k) => `${k} = ?`).join(', ')} WHERE id = ? AND household_id = ?`).bind(...Object.values(data), c.req.param('id'), hid(c)).run()
    return c.json({ ok: true })
  })
  house.delete(`/${path}/:id`, async (c) => {
    await c.env.DB.prepare(`DELETE FROM ${spec.table} WHERE id = ? AND household_id = ?`).bind(c.req.param('id'), hid(c)).run()
    return c.json({ ok: true })
  })
}
