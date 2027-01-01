import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { TbArrowLeft, TbArrowRight } from 'react-icons/tb'
import type { ShoppingList, Dashboard as DashboardData, DueItem, Insight } from '../../shared/types'
import { InsightCard } from '../components/InsightCard'
import { BagArt, MailArt, SunriseArt } from '../components/ListIcons'
import { WeeklySheet } from '../components/WeeklySheet'
import { weekKey } from '../lib/week'
import { CountAmount } from '../components/CountUp'
import { SwipeRow } from '../components/Swipe'
import { Amount, Avatar, Card, CategoryIcon, ErrorState, Segmented, Spinner, StatusPill } from '../components/ui'
import { api, invalidate, setQueryData, useQuery } from '../lib/api'
import { cn } from '../lib/cn'
import { localDateOf, localToday, money, shortDate, timeLabel } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { memberById, useMe } from '../lib/me'
import { TaskCheck } from './Tasks'

const ROWS = 4

function greetingKey(): 'greeting.morning' | 'greeting.noon' | 'greeting.evening' | 'greeting.night' {
  const h = new Date().getHours()
  if (h >= 5 && h < 12) return 'greeting.morning'
  if (h >= 12 && h < 17) return 'greeting.noon'
  if (h >= 17 && h < 22) return 'greeting.evening'
  return 'greeting.night'
}

function SeeAll({ to, what }: { to: string; what: string }) {
  const { t, dir } = useI18n()
  const Arrow = dir === 'rtl' ? TbArrowLeft : TbArrowRight
  return (
    <Link to={to} className="flex min-h-11 items-center justify-center gap-1 border-t border-line text-sm font-medium text-pine">
      {t('common.seeAll', { what })}
      <Arrow size={16} aria-hidden="true" />
    </Link>
  )
}

type Tab = 'due' | 'tasks' | 'week'

/** The roof from the logo, drawn large and soft: the home screen's picture. */
function RoofScene() {
  const bars = [
    { x: 64, h: 70, fill: 'var(--scene-2)' },
    { x: 110, h: 98, fill: 'var(--scene-1)' },
    { x: 156, h: 124, fill: 'var(--apricot)' },
    { x: 202, h: 98, fill: 'var(--scene-1)' },
    { x: 248, h: 70, fill: 'var(--scene-2)' },
  ]
  return (
    <svg viewBox="0 0 320 150" className="mt-1 h-[96px] w-full" aria-hidden="true">
      <rect x="20" y="128" width="280" height="16" rx="8" fill="var(--surface-sunken)" />
      {bars.map((b) => (
        <rect key={b.x} x={b.x} y={132 - b.h} width="34" height={b.h} rx="17" fill={b.fill} />
      ))}
      <circle cx="173" cy="104" r="6" fill="var(--surface-raised)" />
      <circle cx="127" cy="94" r="4.5" fill="var(--surface-raised)" opacity="0.85" />
      <circle cx="219" cy="94" r="4.5" fill="var(--surface-raised)" opacity="0.85" />
      <circle cx="34" cy="32" r="12" fill="var(--sun)" />
    </svg>
  )
}

export function Dashboard() {
  const { t, lang, dir } = useI18n()
  const { data: me } = useMe()
  const { data, error, loading, refresh } = useQuery<DashboardData>('/dashboard')
  const lists = useQuery<ShoppingList[]>(`/shopping?lang=${lang}`)
  const shoppingCount = (lists.data ?? []).reduce((n, l) => n + l.openCount, 0)
  const Arrow = dir === 'rtl' ? TbArrowLeft : TbArrowRight
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab | null>(null)
  const members = me?.members ?? []
  const firstName = me?.user.name.split(' ')[0] ?? ''
  const today = localToday()
  const thisWeek = weekKey(today)
  // The weekly summary opens by itself the first time each week, once per device
  const [weekly, setWeekly] = useState(() => {
    try {
      return localStorage.getItem('roof.weekly') !== thisWeek
    } catch {
      return false
    }
  })
  useEffect(() => {
    if (!weekly) return
    try {
      localStorage.setItem('roof.weekly', thisWeek)
    } catch {
      /* storage unavailable */
    }
  }, [weekly, thisWeek])

  if (loading) return <Spinner label={t('common.loading')} />
  if (error || !data) return <ErrorState onRetry={refresh} />

  const urgentDue = data.due.filter((d) => d.status !== 'later').length
  const todayTasks = data.tasks.today.filter((x) => !x.done).length
  const current: Tab = tab ?? (urgentDue ? 'due' : todayTasks ? 'tasks' : data.due.length ? 'due' : 'week')

  const toggleTask = async (id: string) => {
    setQueryData<DashboardData>('/dashboard', (d) => (d ? { ...d, tasks: { ...d.tasks, today: d.tasks.today.map((x) => (x.id === id ? { ...x, done: !x.done } : x)) } } : d!))
    await api(`/tasks/${id}/toggle`, { method: 'POST' })
    invalidate('/tasks', '/dashboard')
  }
  const settle = async (d: DueItem) => {
    setQueryData<DashboardData>('/dashboard', (x) => (x ? { ...x, due: x.due.filter((i) => i.id !== d.id) } : x!))
    if (d.kind === 'bill') await api(`/bills/${d.id}/pay`, { method: 'POST', body: { paid: true } })
    else await api(`/reminders/${d.id}/done`, { method: 'POST' })
    invalidate('/dashboard', '/bills', '/reminders', '/stats')
  }

  const m = data.money
  const connected = me?.google.gmail || me?.google.calendar
  const cards: Insight[] = data.allClear ? [{ id: 'clear', tone: 'good', key: 'dash.allClear', values: {}, link: '/money/bills' }, ...data.insights.filter((i) => i.id !== 'clear')] : data.insights

  return (
    <div className="flex flex-col gap-3">
      <button type="button" onClick={() => navigate('/money/bills?filter=open')} className="card block w-full p-4 pb-5 text-start">
        <p className="text-sm text-muted">
          {t(greetingKey())}
          {firstName && `, ${firstName}`}
        </p>
        <RoofScene />
        <p className="mt-3 text-[18px] leading-snug">
          {m.overdueCount > 0 ? (
            <>
              <b className="font-semibold text-danger">{t(m.overdueCount === 1 ? 'dash.scene.overdueOne' : 'dash.scene.overdue', { count: m.overdueCount })}</b> {t('dash.scene.look')}
            </>
          ) : m.openCount > 0 ? (
            <>
              <b className="font-semibold text-apricot-ink">{t(m.openCount === 1 ? 'dash.scene.openOne' : 'dash.scene.open', { count: m.openCount })}</b>
              {', '}
              {t('dash.scene.total', { amount: money(m.openTotal, lang, 'ILS', true) })}
            </>
          ) : (
            t('dash.scene.calm')
          )}
        </p>
      </button>
      <div className="grid grid-cols-4 gap-2">
        {[
          { label: t('dash.spent'), value: m.monthSpent, to: '/money/bills', bg: 'bg-apricot-tint' },
          { label: t('dash.expected'), value: m.monthExpected, to: '/money/fixed', bg: 'bg-butter' },
          { label: t('dash.income'), value: m.monthIncome, to: '/money/income', bg: 'bg-pine-tint' },
          { label: t('dash.balanceShort'), value: m.monthBalance, to: '/money/stats', bg: 'bg-lavender' },
        ].map((x) => (
          <Link key={x.label} to={x.to} className={cn('flex min-h-[64px] flex-col justify-center gap-0.5 rounded-[20px] px-2 py-2.5 text-center', x.bg)}>
            <span className="truncate text-[11px] text-ink/70">{x.label}</span>
            <CountAmount whole value={x.value} className="text-[15px] font-semibold" />
          </Link>
        ))}
      </div>

      <button type="button" onClick={() => setWeekly(true)} className="flex min-h-12 items-center gap-3 rounded-[18px] bg-butter px-4 text-start text-sm">
        <span className="shrink-0"><SunriseArt /></span>
        <span className="flex-1">{t('weekly.open')}</span>
        <Arrow size={18} className="text-pine" aria-hidden="true" />
      </button>
      <WeeklySheet open={weekly} onClose={() => setWeekly(false)} />

      {shoppingCount > 0 && (
        <Link to="/tasks/shopping" className="flex min-h-12 items-center gap-3 rounded-[18px] bg-pine-tint px-4 text-sm">
          <span className="shrink-0"><BagArt /></span>
          <span className="flex-1">{t('dash.shopping', { count: shoppingCount })}</span>
          <Arrow size={18} className="text-pine" aria-hidden="true" />
        </Link>
      )}

      {!connected && (
        <a href="/api/auth/connect?what=gmail,calendar" className="flex min-h-12 items-center gap-3 rounded-[18px] bg-apricot-tint px-4 text-sm">
          <span className="shrink-0"><MailArt /></span>
          <span className="flex-1 leading-snug">{t('dash.connect')}</span>
          <span className="font-semibold text-pine">{t('dash.connectCta')}</span>
        </a>
      )}

      {cards.length > 0 && (
        <section aria-label={t('dash.insights')}>
          <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
            {cards.map((i) => (
              <InsightCard key={i.id} insight={i} />
            ))}
          </div>
        </section>
      )}

      <Card as="div" className="p-0">
        <div className="p-2">
          <Segmented
            label={t('nav.home')}
            value={current}
            onChange={setTab}
            options={[
              { value: 'due', label: `${t('dash.dueShort')}${data.due.length ? ` · ${data.due.length}` : ''}` },
              { value: 'tasks', label: `${t('dash.tasks')}${data.tasks.openCount ? ` · ${data.tasks.openCount}` : ''}` },
              { value: 'week', label: `${t('dash.events')}${data.events.length ? ` · ${data.events.length}` : ''}` },
            ]}
          />
        </div>

        {current === 'due' &&
          (data.due.length === 0 ? (
            <p className="px-4 pb-4 text-[15px] text-muted">{t('dash.dueEmpty')}</p>
          ) : (
            <>
              <ul className="divide-y divide-line border-t border-line">
                {data.due.slice(0, ROWS).map((d) => (
                  <li key={`${d.kind}-${d.id}`}>
                    <SwipeRow onSwipe={() => void settle(d)} label={d.kind === 'bill' ? t('bills.status.paid') : t('rem.done')}>
                      <Link to={d.kind === 'reminder' ? '/more/reminders' : `/money/bills?open=${d.id}`} className="flex min-h-14 items-center gap-3 px-4 py-2">
                        <CategoryIcon category={d.category ?? 'other'} size={34} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[15px] font-medium">{d.title}</p>
                          <p className={cn('text-xs', d.status === 'overdue' ? 'text-danger' : d.status === 'later' ? 'text-muted' : 'text-warning')}>
                            {d.status === 'overdue' ? `${t('due.overdue')} · ` : ''}
                            {shortDate(d.dueDate, lang, t)}
                          </p>
                        </div>
                        {d.amount ? <Amount whole value={d.amount} className="text-[16px] font-semibold" /> : <span className="text-xs text-muted">{t('bills.amountPending')}</span>}
                      </Link>
                    </SwipeRow>
                  </li>
                ))}
              </ul>
              <p className="px-4 pt-1 text-center text-[11px] text-muted">{t('dash.swipeHint')}</p>
              <SeeAll to="/money/bills?filter=open" what={t('money.bills')} />
            </>
          ))}

        {current === 'tasks' &&
          (data.tasks.today.length === 0 ? (
            <p className="px-4 pb-4 text-[15px] text-muted">{t('dash.tasksEmpty')}</p>
          ) : (
            <>
              <ul className="divide-y divide-line border-t border-line">
                {data.tasks.today.slice(0, ROWS).map((task) => (
                  <li key={task.id}>
                    <SwipeRow onSwipe={() => void toggleTask(task.id)} label={t('rem.done')}>
                      <div className="flex min-h-14 items-center gap-3 px-4 py-2">
                        <TaskCheck done={task.done} onToggle={() => void toggleTask(task.id)} label={task.title} />
                        <div className="min-w-0 flex-1">
                          <p className={cn('truncate text-[15px]', task.done && 'text-muted line-through')}>{task.title}</p>
                          {task.dueDate && <p className={cn('text-xs', task.dueDate < today ? 'text-danger' : 'text-muted')}>{shortDate(task.dueDate, lang, t)}</p>}
                        </div>
                        <Avatar member={memberById(members, task.assigneeId)} size={26} />
                      </div>
                    </SwipeRow>
                  </li>
                ))}
              </ul>
              {data.tasks.doneThisWeek > 0 && <p className="px-4 pt-1 text-center text-[11px] text-muted">{t('dash.tasksDone', { count: data.tasks.doneThisWeek })}</p>}
              <SeeAll to="/tasks" what={t('nav.tasks')} />
            </>
          ))}

        {current === 'week' &&
          (data.events.length === 0 ? (
            <p className="px-4 pb-4 text-[15px] text-muted">{t('dash.eventsEmpty')}</p>
          ) : (
            <>
              <ul className="divide-y divide-line border-t border-line">
                {data.events.slice(0, ROWS).map((e) => {
                  const owner = memberById(members, e.ownerId)
                  return (
                    <li key={e.id}>
                      <Link to={`/calendar?date=${localDateOf(e.startsAt)}`} className="flex min-h-14 items-center gap-3 px-4 py-2">
                        <div className="w-14 shrink-0 text-xs text-muted">
                          <p className="font-medium text-ink">{shortDate(localDateOf(e.startsAt), lang, t)}</p>
                          <p>{e.allDay ? t('cal.allDay') : timeLabel(e.startsAt, lang)}</p>
                        </div>
                        <p className={cn('min-w-0 flex-1 truncate text-[15px]', e.busyOnly && 'text-muted italic')}>{e.busyOnly ? t('cal.busy') : e.title}</p>
                        {owner ? <Avatar member={owner} size={24} /> : <StatusPill tone="pine">{t('cal.shared')}</StatusPill>}
                      </Link>
                    </li>
                  )
                })}
              </ul>
              <SeeAll to="/calendar" what={t('nav.calendar')} />
            </>
          ))}
      </Card>
    </div>
  )
}
