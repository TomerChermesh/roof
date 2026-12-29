import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { TbAlertTriangle, TbArrowLeft, TbArrowRight, TbBulb, TbCircleCheck, TbMail, TbTrendingDown, TbTrendingUp } from 'react-icons/tb'
import type { Category } from '../../shared/categories'
import type { Dashboard as DashboardData, DueItem, Insight } from '../../shared/types'
import { SwipeRow } from '../components/Swipe'
import { Amount, Avatar, Card, CategoryIcon, ErrorState, Segmented, Spinner, StatusPill } from '../components/ui'
import { api, invalidate, setQueryData, useQuery } from '../lib/api'
import { cn } from '../lib/cn'
import { localDateOf, localToday, money, monthLabel, shortDate, timeLabel } from '../lib/format'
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

const TONE_STYLE: Record<Insight['tone'], string> = {
  alert: 'bg-danger-tint',
  warn: 'bg-warning-tint',
  good: 'bg-pine-tint',
  info: 'bg-apricot-tint',
}

function InsightCard({ insight }: { insight: Insight }) {
  const { t, cat, lang } = useI18n()
  const values: Record<string, string | number> = { ...insight.values }
  if (typeof values.amount === 'number') values.amount = money(values.amount, lang, 'ILS', true)
  if (typeof values.category === 'string') values.category = cat(values.category as Category)
  if (typeof values.month === 'string' && /^\d{4}-\d{2}$/.test(values.month)) values.month = monthLabel(values.month, lang)
  const icon = {
    alert: <TbAlertTriangle className="text-danger" size={22} />,
    warn: insight.key === 'insight.categoryUp' ? <TbTrendingUp className="text-warning" size={22} /> : <TbAlertTriangle className="text-warning" size={22} />,
    good: insight.key === 'insight.categoryDown' ? <TbTrendingDown className="text-success" size={22} /> : <TbCircleCheck className="text-success" size={22} />,
    info: <TbBulb className="text-apricot-ink" size={22} />,
  }[insight.tone]
  const key = insight.key === 'insight.overdue' && insight.values.count === 1 ? 'insight.overdueOne' : insight.key
  return (
    <Link to={insight.link} className={cn('flex min-h-[88px] w-[78%] max-w-[300px] shrink-0 snap-start flex-col gap-2 rounded-[16px] p-3.5', TONE_STYLE[insight.tone])}>
      <span aria-hidden="true">{icon}</span>
      <span className="text-[14px] leading-snug">{t(key as never, values)}</span>
    </Link>
  )
}

type Tab = 'due' | 'tasks' | 'week'

export function Dashboard() {
  const { t, lang } = useI18n()
  const { data: me } = useMe()
  const { data, error, loading, refresh } = useQuery<DashboardData>('/dashboard')
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab | null>(null)
  const members = me?.members ?? []
  const firstName = me?.user.name.split(' ')[0] ?? ''
  const today = localToday()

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
      <div className="flex items-baseline justify-between gap-2 pt-1">
        <h1 className="truncate text-[20px] font-semibold">
          {t(greetingKey())}
          {firstName && `, ${firstName}`}
        </h1>
        <span className="shrink-0 text-sm text-muted">{monthLabel(data.month, lang)}</span>
      </div>

      {!connected && (
        <a href="/api/auth/connect?what=gmail,calendar" className="flex min-h-12 items-center gap-3 rounded-[14px] bg-apricot-tint px-3.5 text-sm">
          <TbMail size={22} className="shrink-0 text-apricot-ink" aria-hidden="true" />
          <span className="flex-1 leading-snug">{t('dash.connect')}</span>
          <span className="font-semibold text-pine">{t('dash.connectCta')}</span>
        </a>
      )}

      <Card as="div" className="p-0">
        <button type="button" onClick={() => navigate('/money/bills?filter=open')} className="flex w-full items-center justify-between gap-3 px-4 pt-3.5 pb-2 text-start">
          <div>
            <p className="text-xs text-muted">{t('dash.openBills')}</p>
            <Amount whole value={m.openTotal} className="text-[30px] leading-9 font-semibold" />
          </div>
          {m.overdueCount > 0 ? <StatusPill tone="danger">{t('dash.overdue', { count: m.overdueCount })}</StatusPill> : m.openCount === 0 ? <StatusPill tone="success">{t('bills.status.paid')} ✓</StatusPill> : null}
        </button>
        <div className="grid grid-cols-4 border-t border-line">
          {[
            { label: t('dash.spent'), value: m.monthSpent, to: '/money/bills' },
            { label: t('dash.expected'), value: m.monthExpected, to: '/money/fixed' },
            { label: t('dash.income'), value: m.monthIncome, to: '/money/income' },
            { label: t('dash.balanceShort'), value: m.monthBalance, to: '/money/stats', tone: m.monthBalance < 0 ? 'text-danger' : m.monthIncome > 0 ? 'text-success' : '' },
          ].map((s, i) => (
            <Link key={s.label} to={s.to} className={cn('flex min-h-14 flex-col justify-center gap-0.5 px-1 py-2 text-center', i > 0 && 'border-s border-line')}>
              <span className="truncate text-[11px] text-muted">{s.label}</span>
              <Amount whole value={s.value} className={cn('text-[13px] font-semibold', s.tone)} />
            </Link>
          ))}
        </div>
      </Card>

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
                        {d.amount !== null && <Amount whole value={d.amount} className="text-[15px] font-semibold" />}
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
