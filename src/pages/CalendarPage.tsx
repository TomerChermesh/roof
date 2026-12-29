import { useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { TbBell, TbCalendarEvent, TbChevronLeft, TbChevronRight, TbPlus, TbReceipt } from 'react-icons/tb'
import { addDays, addMonths } from '../../shared/dates'
import type { Bill, CalendarEvent, Me, Reminder } from '../../shared/types'
import { EventForm } from '../components/forms'
import { Sheet } from '../components/Sheet'
import { Amount, Avatar, Button, Card, Empty, IconButton, PageHeader, Segmented, Spinner, StatusPill } from '../components/ui'
import { useQuery } from '../lib/api'
import { localDateOf, localToday, monthLabel, timeLabel, weekdayLabel } from '../lib/format'
import { cn } from '../lib/cn'
import { useI18n } from '../lib/i18n'
import { memberById, useMe } from '../lib/me'

interface DayItem {
  key: string
  kind: 'event' | 'bill' | 'reminder'
  title: string
  time: string | null
  event?: CalendarEvent
  ownerId?: string | null
  amount?: number | null
}

function eventDays(e: CalendarEvent): string[] {
  const start = localDateOf(e.startsAt)
  // All-day events end on the next day (exclusive), timed events on their own day
  const endRaw = localDateOf(e.endsAt)
  const end = e.allDay ? addDays(endRaw, -1) : endRaw
  const days = [start]
  let d = start
  while (d < end && days.length < 31) {
    d = addDays(d, 1)
    days.push(d)
  }
  return days
}

function memberColor(me: Me | undefined, id: string | null | undefined): string {
  const m = memberById(me?.members ?? [], id)
  if (!m) return 'var(--apricot)'
  return m.color === 'pine' || m.color === 'apricot' ? `var(--${m.color})` : `var(--cat-${m.color})`
}

export function CalendarPage() {
  const { t, lang, dir } = useI18n()
  const { data: me } = useMe()
  const [params, setParams] = useSearchParams()
  const today = localToday()
  const selected = params.get('date') ?? today
  const [month, setMonth] = useState(selected.slice(0, 7))
  const [view, setView] = useState<'week' | 'month'>(() => {
    try {
      return localStorage.getItem('roof-cal-view') === 'month' ? 'month' : 'week'
    } catch {
      return 'week'
    }
  })
  const touchX = useRef<number | null>(null)
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<CalendarEvent | null>(null)
  const { data: events, loading } = useQuery<CalendarEvent[]>('/events')
  const { data: bills } = useQuery<Bill[]>('/bills')
  const { data: reminders } = useQuery<Reminder[]>('/reminders')

  const byDay = useMemo(() => {
    const map = new Map<string, DayItem[]>()
    const push = (d: string, item: DayItem) => map.set(d, [...(map.get(d) ?? []), item])
    for (const e of events ?? []) {
      for (const d of eventDays(e)) push(d, { key: `e-${e.id}-${d}`, kind: 'event', title: e.busyOnly ? t('cal.busy') : e.title, time: e.allDay ? null : e.startsAt, event: e, ownerId: e.ownerId })
    }
    for (const b of bills ?? []) if (b.dueDate && b.status === 'open') push(b.dueDate, { key: `b-${b.id}`, kind: 'bill', title: b.provider, time: null, amount: b.amount })
    for (const r of reminders ?? []) if (r.active) push(r.nextDue, { key: `r-${r.id}`, kind: 'reminder', title: r.title, time: null, amount: r.amount })
    for (const list of map.values()) list.sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''))
    return map
  }, [events, bills, reminders, t])

  // Sunday-first grid, as in Israel
  const first = `${month}-01`
  const startPad = new Date(first + 'T12:00:00').getDay()
  const gridStart = addDays(first, -startPad)
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
  const monthCells = cells.slice(35).every((d) => d.slice(0, 7) !== month) ? cells.slice(0, 35) : cells
  const weekStart = addDays(selected, -new Date(selected + 'T12:00:00').getDay())
  const weeks = view === 'week' ? Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)) : monthCells
  const weekdayNames = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(lang === 'he' ? 'he-IL' : 'en-IL', { weekday: 'narrow' }).format(new Date(addDays(gridStart, i) + 'T12:00:00')))
  const dayItems = byDay.get(selected) ?? []
  const Prev = dir === 'rtl' ? TbChevronRight : TbChevronLeft
  const Next = dir === 'rtl' ? TbChevronLeft : TbChevronRight
  const select = (d: string) => {
    setParams({ date: d }, { replace: true })
    if (d.slice(0, 7) !== month) setMonth(d.slice(0, 7))
  }
  const step = (n: number) => {
    if (view === 'week') select(addDays(selected, n * 7))
    else setMonth(addMonths(first, n).slice(0, 7))
  }
  const changeView = (v: 'week' | 'month') => {
    setView(v)
    try {
      localStorage.setItem('roof-cal-view', v)
    } catch {
      /* storage unavailable */
    }
  }
  const forward = dir === 'rtl' ? -1 : 1

  return (
    <div>
      <PageHeader
        title={t('cal.title')}
        action={
          <div className="w-40">
            <Segmented label={t('cal.title')} value={view} onChange={changeView} options={[{ value: 'week', label: t('cal.week') }, { value: 'month', label: t('cal.month') }]} />
          </div>
        }
      />
      {me && !me.google.calendar && (
        <Card className="mb-3 flex items-center gap-3 bg-apricot-tint">
          <p className="flex-1 text-sm leading-snug">{t('cal.connect')}</p>
          <a href="/api/auth/connect?what=calendar" className="inline-flex min-h-10 items-center rounded-[12px] bg-pine px-3 text-sm font-medium text-on-pine">
            {t('set.connect')}
          </a>
        </Card>
      )}
      <Card className="px-2 pt-2 pb-3">
        <div className="flex items-center justify-between px-1">
          <IconButton label={t('cal.prev')} onClick={() => step(-1)}>
            <Prev size={22} />
          </IconButton>
          <button type="button" className="text-[17px] font-semibold" onClick={() => { setMonth(today.slice(0, 7)); select(today) }}>
            {monthLabel(month, lang)}
          </button>
          <IconButton label={t('cal.next')} onClick={() => step(1)}>
            <Next size={22} />
          </IconButton>
        </div>
        <div className="grid grid-cols-7 text-center text-xs text-muted" aria-hidden="true">
          {weekdayNames.map((n, i) => (
            <span key={i} className="py-1">
              {n}
            </span>
          ))}
        </div>
        <div
          className="grid grid-cols-7 gap-y-1"
          role="grid"
          aria-label={monthLabel(month, lang)}
          onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (touchX.current === null) return
            const dx = e.changedTouches[0].clientX - touchX.current
            touchX.current = null
            // Swipe the grid to move a week or a month
            if (Math.abs(dx) > 50) step(dx < 0 ? forward : -forward)
          }}
        >
          {weeks.map((d) => {
            const items = byDay.get(d) ?? []
            const inMonth = view === 'week' || d.slice(0, 7) === month
            const isSel = d === selected
            return (
              <button
                key={d}
                type="button"
                role="gridcell"
                aria-selected={isSel}
                aria-label={`${weekdayLabel(d, lang)}${items.length ? `, ${items.length}` : ''}`}
                onClick={() => select(d)}
                className="flex h-12 flex-col items-center justify-center gap-1"
              >
                <span className={cn('inline-flex size-8 items-center justify-center rounded-full text-sm tabular', isSel ? 'bg-pine font-semibold text-on-pine' : d === today ? 'font-semibold text-apricot-ink' : inMonth ? 'text-ink' : 'text-muted/50')}>
                  {Number(d.slice(8))}
                </span>
                <span className="flex h-1.5 gap-0.5" aria-hidden="true">
                  {items.slice(0, 3).map((it) => (
                    <span key={it.key} className="size-1.5 rounded-full" style={{ background: it.kind === 'event' ? memberColor(me, it.ownerId) : it.kind === 'bill' ? 'var(--warning)' : 'var(--ink-muted)' }} />
                  ))}
                </span>
              </button>
            )
          })}
        </div>
      </Card>

      <div className="mt-4 mb-2 flex items-center justify-between">
        <h2 className="text-[17px] font-semibold">{weekdayLabel(selected, lang)}</h2>
        <Button variant="ghost" onClick={() => setAdding(true)} className="px-2">
          <TbPlus size={18} aria-hidden="true" />
          {t('add.event')}
        </Button>
      </div>
      {loading && <Spinner label={t('common.loading')} />}
      {!loading && dayItems.length === 0 && <Empty icon={TbCalendarEvent}>{t('cal.empty')}</Empty>}
      {dayItems.length > 0 && (
        <Card as="div" className="p-0">
          <ul className="divide-y divide-line">
            {dayItems.map((it) => {
              const owner = memberById(me?.members ?? [], it.ownerId)
              const editable = it.event?.source === 'app'
              const content = (
                <>
                  <span className="w-12 shrink-0 text-xs text-muted tabular">{it.time ? timeLabel(it.time, lang) : it.kind === 'event' ? t('cal.allDay') : ''}</span>
                  <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: it.kind === 'event' ? memberColor(me, it.ownerId) : it.kind === 'bill' ? 'var(--warning)' : 'var(--ink-muted)' }} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className={cn('flex items-center gap-1.5 truncate text-[15px]', it.event?.busyOnly && 'text-muted italic')}>
                      {it.kind === 'bill' && <TbReceipt size={16} className="shrink-0 text-warning" aria-hidden="true" />}
                      {it.kind === 'reminder' && <TbBell size={16} className="shrink-0 text-muted" aria-hidden="true" />}
                      {it.title}
                    </p>
                    {it.event?.location && <p className="truncate text-xs text-muted">{it.event.location}</p>}
                  </div>
                  {it.amount ? <Amount value={it.amount} className="text-sm font-medium" /> : owner ? <Avatar member={owner} size={24} /> : it.kind === 'event' ? <StatusPill tone="pine">{t('cal.shared')}</StatusPill> : null}
                </>
              )
              return (
                <li key={it.key}>
                  {editable ? (
                    <button type="button" onClick={() => setEditing(it.event!)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-start active:bg-sunken">
                      {content}
                    </button>
                  ) : (
                    <div className="flex min-h-14 items-center gap-3 px-4 py-2" title={owner ? t('cal.fromGoogle', { name: owner.name }) : undefined}>
                      {content}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </Card>
      )}

      <Sheet open={adding} onClose={() => setAdding(false)} title={t('cal.new')}>
        {adding && <EventForm date={selected} onDone={() => setAdding(false)} />}
      </Sheet>
      <Sheet open={Boolean(editing)} onClose={() => setEditing(null)} title={t('cal.edit')}>
        {editing && <EventForm key={editing.id} initial={editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </div>
  )
}
