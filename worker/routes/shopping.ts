// Shopping lists, their items, and the household's buying history (for suggestions).

import { Hono, type Context } from 'hono'
import { aisleFor, aislesFor, AISLES, LIST_KINDS, nameKey, parseItem, type Aisle, type ListKind } from '../../shared/shopping'
import type { ShoppingItem, ShoppingList } from '../../shared/types'
import type { AppEnv } from '../env'
import { newId } from '../lib/crypto'
import { requireHousehold } from '../lib/session'

export const shopping = new Hono<AppEnv>()
shopping.use('*', requireHousehold)

const hid = (c: Context<AppEnv>) => c.get('user').householdId as string
const DEFAULT_NAMES: Record<ListKind, { he: string; en: string }> = {
  grocery: { he: 'סופר', en: 'Groceries' },
  pharm: { he: 'פארם', en: 'Pharmacy' },
  home: { he: 'לבית', en: 'Home' },
  other: { he: 'אחר', en: 'Other' },
}

interface ItemRow {
  id: string
  list_id: string
  name: string
  qty: string | null
  note: string | null
  aisle: Aisle
  checked: number
  added_by: string | null
  created_at: string
}
const toItem = (r: ItemRow): ShoppingItem => ({ id: r.id, listId: r.list_id, name: r.name, qty: r.qty, note: r.note, aisle: r.aisle, checked: Boolean(r.checked), addedBy: r.added_by, createdAt: r.created_at })

async function ownList(c: Context<AppEnv>, id: string) {
  return c.env.DB.prepare('SELECT id, kind FROM shopping_lists WHERE id = ? AND household_id = ?').bind(id, hid(c)).first<{ id: string; kind: ListKind }>()
}

// Lists with what's left on each. The supermarket list is made the first time anyone opens shopping.
shopping.get('/', async (c) => {
  const q = () =>
    c.env.DB.prepare(
      `SELECT l.id, l.name, l.kind, l.position,
        (SELECT COUNT(*) FROM shopping_items i WHERE i.list_id = l.id AND i.checked = 0) AS open_count
       FROM shopping_lists l WHERE l.household_id = ? ORDER BY l.position, l.created_at`,
    )
      .bind(hid(c))
      .all<{ id: string; name: string; kind: ListKind; position: number; open_count: number }>()
  let rows = await q()
  if (!rows.results.length) {
    const lang = c.req.query('lang') === 'en' ? 'en' : 'he'
    await c.env.DB.prepare('INSERT INTO shopping_lists (id, household_id, name, kind, position) VALUES (?, ?, ?, ?, 0)').bind(newId(), hid(c), DEFAULT_NAMES.grocery[lang], 'grocery').run()
    rows = await q()
  }
  return c.json(rows.results.map((r): ShoppingList => ({ id: r.id, name: r.name, kind: r.kind, openCount: r.open_count })))
})

shopping.post('/lists', async (c) => {
  const b = (await c.req.json().catch(() => ({}))) as { name?: unknown; kind?: unknown }
  const kind = LIST_KINDS.includes(b.kind as ListKind) ? (b.kind as ListKind) : 'other'
  const name = typeof b.name === 'string' && b.name.trim() ? b.name.trim().slice(0, 40) : DEFAULT_NAMES[kind].he
  const pos = await c.env.DB.prepare('SELECT COALESCE(MAX(position), 0) + 1 AS p FROM shopping_lists WHERE household_id = ?').bind(hid(c)).first<{ p: number }>()
  const id = newId()
  await c.env.DB.prepare('INSERT INTO shopping_lists (id, household_id, name, kind, position) VALUES (?, ?, ?, ?, ?)').bind(id, hid(c), name, kind, pos?.p ?? 1).run()
  return c.json({ id, name, kind, openCount: 0 } satisfies ShoppingList, 201)
})

shopping.patch('/lists/:id', async (c) => {
  const b = (await c.req.json().catch(() => ({}))) as { name?: unknown }
  const name = typeof b.name === 'string' ? b.name.trim().slice(0, 40) : ''
  if (!name) return c.json({ error: 'invalid' }, 400)
  await c.env.DB.prepare('UPDATE shopping_lists SET name = ? WHERE id = ? AND household_id = ?').bind(name, c.req.param('id'), hid(c)).run()
  return c.json({ ok: true })
})

shopping.delete('/lists/:id', async (c) => {
  const count = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM shopping_lists WHERE household_id = ?').bind(hid(c)).first<{ n: number }>()
  if ((count?.n ?? 0) <= 1) return c.json({ error: 'last_list' }, 409)
  await c.env.DB.prepare('DELETE FROM shopping_lists WHERE id = ? AND household_id = ?').bind(c.req.param('id'), hid(c)).run()
  return c.json({ ok: true })
})

// One list: its items, the household's usual items for this kind of list, and the history for suggestions
shopping.get('/lists/:id', async (c) => {
  const list = await ownList(c, c.req.param('id'))
  if (!list) return c.json({ error: 'not_found' }, 404)
  const [items, usual] = await c.env.DB.batch([
    c.env.DB.prepare('SELECT * FROM shopping_items WHERE list_id = ? ORDER BY checked, created_at').bind(list.id),
    c.env.DB.prepare('SELECT name, aisle, times FROM shopping_history WHERE household_id = ? AND kind = ? ORDER BY times DESC, last_at DESC LIMIT 60').bind(hid(c), list.kind),
  ])
  return c.json({ items: (items.results as unknown as ItemRow[]).map(toItem), usual: usual.results as { name: string; aisle: Aisle; times: number }[] })
})

shopping.post('/lists/:id/items', async (c) => {
  const list = await ownList(c, c.req.param('id'))
  if (!list) return c.json({ error: 'not_found' }, 404)
  const b = (await c.req.json().catch(() => ({}))) as { text?: unknown }
  const text = typeof b.text === 'string' ? b.text.slice(0, 120) : ''
  const { name, qty } = parseItem(text)
  if (!name) return c.json({ error: 'invalid' }, 400)
  // The aisle the household used last time wins over the guess
  const known = await c.env.DB.prepare('SELECT aisle FROM shopping_history WHERE household_id = ? AND kind = ? AND name_key = ?').bind(hid(c), list.kind, nameKey(name)).first<{ aisle: Aisle }>()
  // Already on the list and not bought yet: add to it instead of a second line
  const dup = await c.env.DB.prepare('SELECT * FROM shopping_items WHERE list_id = ? AND checked = 0 AND lower(name) = ?').bind(list.id, nameKey(name)).first<ItemRow>()
  if (dup) {
    if (qty) await c.env.DB.prepare(`UPDATE shopping_items SET qty = ?, updated_at = datetime('now') WHERE id = ?`).bind(qty, dup.id).run()
    return c.json(toItem({ ...dup, qty: qty ?? dup.qty }))
  }
  const id = newId()
  const aisle = known && aislesFor(list.kind).includes(known.aisle) ? known.aisle : aisleFor(name, list.kind)
  await c.env.DB.prepare('INSERT INTO shopping_items (id, household_id, list_id, name, qty, aisle, added_by) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, hid(c), list.id, name, qty, aisle, c.get('user').id).run()
  const row = await c.env.DB.prepare('SELECT * FROM shopping_items WHERE id = ?').bind(id).first<ItemRow>()
  return c.json(toItem(row as ItemRow), 201)
})

shopping.patch('/items/:id', async (c) => {
  const b = (await c.req.json().catch(() => ({}))) as { checked?: unknown; qty?: unknown; note?: unknown; aisle?: unknown; name?: unknown }
  const sets: string[] = []
  const vals: unknown[] = []
  const set = (col: string, v: unknown) => {
    sets.push(`${col} = ?`)
    vals.push(v)
  }
  const clean = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)
  if (typeof b.checked === 'boolean') set('checked', b.checked ? 1 : 0)
  if (b.qty === null || typeof b.qty === 'string') set('qty', clean(b.qty, 20))
  if (b.note === null || typeof b.note === 'string') set('note', clean(b.note, 120))
  if (typeof b.name === 'string' && b.name.trim()) set('name', b.name.trim().slice(0, 80))
  if (typeof b.aisle === 'string' && (AISLES as readonly string[]).includes(b.aisle)) set('aisle', b.aisle)
  if (!sets.length) return c.json({ error: 'invalid' }, 400)
  const res = await c.env.DB.prepare(`UPDATE shopping_items SET ${sets.join(', ')}, updated_at = datetime('now') WHERE id = ? AND household_id = ?`).bind(...vals, c.req.param('id'), hid(c)).run()
  if (!res.meta.changes) return c.json({ error: 'not_found' }, 404)
  const row = await c.env.DB.prepare('SELECT * FROM shopping_items WHERE id = ?').bind(c.req.param('id')).first<ItemRow>()
  return c.json(toItem(row as ItemRow))
})

shopping.delete('/items/:id', async (c) => {
  await c.env.DB.prepare('DELETE FROM shopping_items WHERE id = ? AND household_id = ?').bind(c.req.param('id'), hid(c)).run()
  return c.json({ ok: true })
})

// Done shopping: what's in the cart leaves the list and counts toward the household's usual items
shopping.post('/lists/:id/finish', async (c) => {
  const list = await ownList(c, c.req.param('id'))
  if (!list) return c.json({ error: 'not_found' }, 404)
  const bought = await c.env.DB.prepare('SELECT name, aisle FROM shopping_items WHERE list_id = ? AND checked = 1').bind(list.id).all<{ name: string; aisle: Aisle }>()
  const stmts = bought.results.map((i) =>
    c.env.DB.prepare(
      `INSERT INTO shopping_history (household_id, kind, name_key, name, aisle) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (household_id, kind, name_key) DO UPDATE SET times = times + 1, last_at = datetime('now'), name = excluded.name, aisle = excluded.aisle`,
    ).bind(hid(c), list.kind, nameKey(i.name), i.name, i.aisle),
  )
  stmts.push(c.env.DB.prepare('DELETE FROM shopping_items WHERE list_id = ? AND checked = 1').bind(list.id))
  await c.env.DB.batch(stmts)
  return c.json({ ok: true, bought: bought.results.length })
})
