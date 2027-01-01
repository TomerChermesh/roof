import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { TbBrandWhatsapp, TbChevronDown, TbPlus } from 'react-icons/tb'
import { AISLE_LABELS, aisleOn, aislesFor, LIST_KINDS, type Aisle, type ListKind } from '../../shared/shopping'
import type { ShoppingItem, ShoppingList } from '../../shared/types'
import { BagArt, BasketArt, PillArt, SofaArt } from '../components/ListIcons'
import { Sheet } from '../components/Sheet'
import { SwipeRow } from '../components/Swipe'
import { TodoTabs } from '../components/TodoTabs'
import { Avatar, Button, Card, ErrorState, Field, IconButton, Input, Select, Spinner } from '../components/ui'
import { api, invalidate, setQueryData, useQuery } from '../lib/api'
import { cn } from '../lib/cn'
import { ask } from '../lib/confirm'
import { useI18n } from '../lib/i18n'
import { memberById, useMe } from '../lib/me'
import { TaskCheck } from './Tasks'

interface ListData {
  items: ShoppingItem[]
  usual: { name: string; aisle: Aisle; times: number }[]
}

const KIND_ART: Record<ListKind, (p: { size?: number }) => React.ReactElement> = { grocery: BagArt, pharm: PillArt, home: SofaArt, other: BasketArt }

/** Refreshes a query every few seconds while the screen is in front, so the list is shared live. */
function usePoll(keys: (string | null)[], ms = 5000) {
  const joined = keys.join('|')
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') invalidate(...joined.split('|').filter(Boolean))
    }, ms)
    return () => clearInterval(id)
  }, [joined, ms])
}

export function Shopping() {
  const { t, lang } = useI18n()
  const { data: me } = useMe()
  const [params, setParams] = useSearchParams()
  const lists = useQuery<ShoppingList[]>(`/shopping?lang=${lang}`)
  const listId = params.get('list') ?? lists.data?.[0]?.id ?? null
  const list = lists.data?.find((l) => l.id === listId) ?? lists.data?.[0]
  const key = list ? `/shopping/lists/${list.id}` : null
  const { data, error, loading, refresh } = useQuery<ListData>(key, 3000)
  usePoll([key, `/shopping?lang=${lang}`])

  const [text, setText] = useState('')
  const [editing, setEditing] = useState<ShoppingItem | null>(null)
  const [newList, setNewList] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const members = me?.members ?? []

  const open = useMemo(() => (data?.items ?? []).filter((i) => !i.checked), [data])
  const cart = useMemo(() => (data?.items ?? []).filter((i) => i.checked), [data])
  const kind: ListKind = list?.kind ?? 'grocery'
  const byAisle = useMemo(() => aislesFor(kind).map((a) => ({ aisle: a, items: open.filter((i) => aisleOn(i, kind) === a) })).filter((g) => g.items.length), [open, kind])
  // A list with one department (or "other" only) needs no department headings
  const showAisles = byAisle.length > 1 || (byAisle.length === 1 && byAisle[0].aisle !== 'other')
  const onList = new Set((data?.items ?? []).filter((i) => !i.checked).map((i) => i.name.trim().toLowerCase()))
  const usual = (data?.usual ?? []).filter((u) => !onList.has(u.name.trim().toLowerCase()))
  const typed = text.trim().toLowerCase()
  const suggestions = typed.length >= 1 ? usual.filter((u) => u.name.toLowerCase().includes(typed)).slice(0, 5) : []

  const refreshAll = () => key && invalidate(key, `/shopping?lang=${lang}`, '/dashboard')

  const add = async (value: string) => {
    const v = value.trim()
    if (!v || !list || !key) return
    setText('')
    input.current?.focus()
    await api(`/shopping/lists/${list.id}/items`, { method: 'POST', body: { text: v } })
    refreshAll()
  }
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    void add(text)
  }
  const toggle = async (item: ShoppingItem) => {
    if (!key) return
    navigator.vibrate?.(8)
    setQueryData<ListData>(key, (old) => ({ usual: old?.usual ?? [], items: (old?.items ?? []).map((i) => (i.id === item.id ? { ...i, checked: !i.checked } : i)) }))
    await api(`/shopping/items/${item.id}`, { method: 'PATCH', body: { checked: !item.checked } })
    refreshAll()
  }
  const remove = async (item: ShoppingItem) => {
    if (!key) return
    setQueryData<ListData>(key, (old) => ({ usual: old?.usual ?? [], items: (old?.items ?? []).filter((i) => i.id !== item.id) }))
    await api(`/shopping/items/${item.id}`, { method: 'DELETE' })
    refreshAll()
  }
  const finish = async () => {
    if (!list) return
    await api(`/shopping/lists/${list.id}/finish`, { method: 'POST' })
    setCartOpen(false)
    refreshAll()
  }
  const share = () => {
    if (!list) return
    const lines = [`*${list.name}*`, ...byAisle.flatMap((g) => [``, ...(showAisles ? [`_${AISLE_LABELS[g.aisle][lang]}_`] : []), ...g.items.map((i) => `• ${i.qty ? `${i.qty} ` : ''}${i.name}${i.note ? ` (${i.note})` : ''}`)])]
    window.open(`https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener')
  }

  return (
    <div>
      <TodoTabs />

      {/* Lists: the supermarket first, then pharmacy, home and any other the household made */}
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {(lists.data ?? []).map((l) => {
          const Art = KIND_ART[l.kind]
          const active = l.id === list?.id
          return (
            <button
              key={l.id}
              type="button"
              onClick={() => setParams({ list: l.id }, { replace: true })}
              aria-pressed={active}
              className={cn('flex min-h-11 shrink-0 items-center gap-2 rounded-full ps-2 pe-3.5 text-sm', active ? 'bg-pine-tint font-semibold text-pine' : 'bg-raised text-muted shadow-[0_2px_8px_rgba(240,138,93,0.08)]')}
            >
              <Art size={24} />
              {l.name}
              {l.openCount > 0 && <span className={cn('rounded-full px-1.5 text-xs', active ? 'bg-raised text-pine' : 'bg-sunken')}>{l.openCount}</span>}
            </button>
          )
        })}
        <button type="button" onClick={() => setNewList(true)} className="flex min-h-11 shrink-0 items-center gap-1 rounded-full border border-dashed border-line px-3.5 text-sm text-muted">
          <TbPlus size={16} aria-hidden="true" />
          {t('shop.newList')}
        </button>
      </div>

      {/* Add: type, pick a suggestion, or tap one of the usual items */}
      <form onSubmit={onSubmit} className="relative flex gap-2">
        <Input ref={input} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('shop.add')} aria-label={t('shop.add')} autoComplete="off" enterKeyHint="done" />
        <IconButton label={t('common.add')} type="submit" className="bg-pine text-on-pine">
          <TbPlus size={22} />
        </IconButton>
        {suggestions.length > 0 && (
          <ul className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-[20px] bg-raised shadow-card" role="listbox" aria-label={t('shop.suggestions')}>
            {suggestions.map((s) => (
              <li key={s.name}>
                <button type="button" role="option" aria-selected="false" onClick={() => void add(s.name)} className="flex min-h-11 w-full items-center justify-between px-4 text-start text-[15px] active:bg-sunken">
                  {s.name}
                  <span className="text-xs text-muted">{AISLE_LABELS[aisleOn(s, kind)][lang]}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </form>
      {usual.length > 0 && (
        <div className="-mx-4 mt-2 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" aria-label={t('shop.usual')}>
          {usual.slice(0, 12).map((u) => (
            <button key={u.name} type="button" onClick={() => void add(u.name)} className="flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-sunken px-3 text-sm">
              <TbPlus size={14} aria-hidden="true" className="text-muted" />
              {u.name}
            </button>
          ))}
        </div>
      )}

      {(lists.loading || loading) && <Spinner label={t('common.loading')} />}
      {error || lists.error ? <ErrorState onRetry={refresh} /> : null}

      {data && open.length === 0 && (
        <div className="flex flex-col items-center gap-2 px-6 py-10 text-center text-muted">
          {list && (() => { const Art = KIND_ART[list.kind]; return <Art size={56} /> })()}
          <p className="text-[15px]">{cart.length ? t('shop.allInCart') : t('shop.empty')}</p>
        </div>
      )}

      {byAisle.length > 0 && (
        <Card as="div" className="mt-4 !p-0">
          {byAisle.map((g, gi) => (
            <section key={g.aisle} aria-label={AISLE_LABELS[g.aisle][lang]} className={cn(gi > 0 && 'border-t border-line')}>
              {showAisles && <h2 className="px-4 pt-3 pb-0.5 text-xs font-semibold text-muted">{AISLE_LABELS[g.aisle][lang]}</h2>}
              <ul>
                {g.items.map((item) => (
                  <li key={item.id}>
                    <SwipeRow onSwipe={() => void toggle(item)} label={t('shop.toCart')}>
                      <div className="flex min-h-12 items-center gap-3 px-4">
                        <TaskCheck done={false} onToggle={() => void toggle(item)} label={item.name} />
                        <button type="button" onClick={() => setEditing(item)} className="min-w-0 flex-1 py-2 text-start">
                          <p className="truncate text-[15px] leading-snug">
                            {item.qty && <b className="font-semibold text-apricot-ink">{item.qty} </b>}
                            {item.name}
                          </p>
                          {item.note && <p className="truncate text-xs text-muted">{item.note}</p>}
                        </button>
                        {members.length > 1 && <Avatar member={memberById(members, item.addedBy)} size={20} />}
                      </div>
                    </SwipeRow>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </Card>
      )}

      {/* The cart: what's been picked, and the one action that closes the trip */}
      {cart.length > 0 && (
        <Card as="div" className="mt-3 !p-0">
          <button type="button" onClick={() => setCartOpen((v) => !v)} aria-expanded={cartOpen} className="flex min-h-14 w-full items-center gap-3 px-4 text-start">
            <span className="flex-1 text-[15px] font-semibold">{t('shop.cart', { count: cart.length })}</span>
            <TbChevronDown size={18} className={cn('text-muted transition-transform', cartOpen && 'rotate-180')} aria-hidden="true" />
          </button>
          {cartOpen && (
            <ul className="divide-y divide-line border-t border-line">
              {cart.map((item) => (
                <li key={item.id} className="flex min-h-12 items-center gap-3 px-4">
                  <TaskCheck done onToggle={() => void toggle(item)} label={item.name} />
                  <span className="flex-1 truncate text-[15px] text-muted line-through">
                    {item.qty ? `${item.qty} ` : ''}
                    {item.name}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-line p-3">
            <Button className="w-full" onClick={() => void finish()}>
              {t('shop.finish')}
            </Button>
          </div>
        </Card>
      )}

      {open.length > 0 && (
        <button type="button" onClick={share} className="mx-auto mt-4 flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-medium text-pine">
          <TbBrandWhatsapp size={18} aria-hidden="true" />
          {t('shop.share')}
        </button>
      )}

      <Sheet open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.name ?? ''}>
        {editing && <ItemForm key={editing.id} item={editing} kind={kind} onDone={() => { setEditing(null); refreshAll() }} onDelete={() => { void remove(editing); setEditing(null) }} />}
      </Sheet>
      <Sheet open={newList} onClose={() => setNewList(false)} title={t('shop.newList')}>
        {newList && (
          <NewListForm
            existing={lists.data ?? []}
            onDone={(id) => {
              setNewList(false)
              invalidate(`/shopping?lang=${lang}`)
              if (id) setParams({ list: id }, { replace: true })
            }}
          />
        )}
      </Sheet>
      {list && (lists.data?.length ?? 0) > 1 && (
        <button
          type="button"
          onClick={async () => {
            if (!(await ask({ title: t('shop.deleteList', { name: list.name }), body: t('shop.deleteListBody'), confirmLabel: t('common.delete') }))) return
            await api(`/shopping/lists/${list.id}`, { method: 'DELETE' })
            setParams({}, { replace: true })
            invalidate(`/shopping?lang=${lang}`)
          }}
          className="mx-auto mt-2 block min-h-11 px-4 text-sm text-muted"
        >
          {t('shop.deleteList', { name: list.name })}
        </button>
      )}
    </div>
  )
}

function ItemForm({ item, kind, onDone, onDelete }: { item: ShoppingItem; kind: ListKind; onDone: () => void; onDelete: () => void }) {
  const { t, lang } = useI18n()
  const [name, setName] = useState(item.name)
  const [qty, setQty] = useState(item.qty ?? '')
  const [note, setNote] = useState(item.note ?? '')
  const [aisle, setAisle] = useState<Aisle>(aisleOn(item, kind))
  const save = async (e: FormEvent) => {
    e.preventDefault()
    await api(`/shopping/items/${item.id}`, { method: 'PATCH', body: { name, qty, note, aisle } })
    onDone()
  }
  return (
    <form onSubmit={save} className="flex flex-col gap-4 pb-6">
      <Field label={t('shop.item')} htmlFor="si-name">
        <Input id="si-name" value={name} onChange={(e) => setName(e.target.value)} required />
      </Field>
      <div className={cn('grid gap-3', aislesFor(kind).length > 1 && 'grid-cols-2')}>
        <Field label={t('shop.qty')} htmlFor="si-qty">
          <Input id="si-qty" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="2" />
        </Field>
        {aislesFor(kind).length > 1 && (
        <Field label={t('shop.aisle')} htmlFor="si-aisle">
          <Select id="si-aisle" value={aisle} onChange={(e) => setAisle(e.target.value as Aisle)}>
            {aislesFor(kind).map((a) => (
              <option key={a} value={a}>
                {AISLE_LABELS[a][lang]}
              </option>
            ))}
          </Select>
        </Field>
        )}
      </div>
      <Field label={t('shop.note')} htmlFor="si-note" hint={t('shop.noteHint')}>
        <Input id="si-note" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <div className="flex gap-2">
        <Button type="submit" className="flex-1">
          {t('common.save')}
        </Button>
        <Button type="button" variant="danger" onClick={onDelete}>
          {t('common.delete')}
        </Button>
      </div>
    </form>
  )
}

function NewListForm({ existing, onDone }: { existing: ShoppingList[]; onDone: (id?: string) => void }) {
  const { t } = useI18n()
  const taken = new Set(existing.map((l) => l.kind))
  const [kind, setKind] = useState<ListKind>(LIST_KINDS.find((k) => !taken.has(k)) ?? 'other')
  const [name, setName] = useState('')
  const save = async (e: FormEvent) => {
    e.preventDefault()
    const res = await api<ShoppingList>('/shopping/lists', { method: 'POST', body: { kind, name: name.trim() || t(`shop.kind.${kind}`) } })
    onDone(res.id)
  }
  return (
    <form onSubmit={save} className="flex flex-col gap-4 pb-6">
      <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label={t('shop.kind')}>
        {LIST_KINDS.map((k) => {
          const Art = KIND_ART[k]
          return (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)} className={cn('flex flex-col items-center gap-1.5 rounded-[20px] py-3 text-sm', kind === k ? 'bg-pine-tint font-semibold text-pine' : 'bg-sunken')}>
              <Art size={30} />
              {t(`shop.kind.${k}`)}
            </button>
          )
        })}
      </div>
      <Field label={t('shop.listName')} htmlFor="sl-name">
        <Input id="sl-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t(`shop.kind.${kind}`)} />
      </Field>
      <Button type="submit">{t('shop.create')}</Button>
    </form>
  )
}
