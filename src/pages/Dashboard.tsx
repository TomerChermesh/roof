import { Link, useNavigate } from 'react-router'
import { TbAlertTriangle, TbArrowLeft, TbArrowRight, TbBulb, TbCircleCheck, TbMail, TbTrendingDown, TbTrendingUp } from 'react-icons/tb'
import type { Category } from '../../shared/categories'
import type { Dashboard as DashboardData, Insight } from '../../shared/types'
import { api, invalidate, setQueryData, useQuery } from '../lib/api'
import { money, monthLabel, shortDate, timeLabel, localDateOf } from '../lib/format'
import { cn } from '../lib/cn'
import { useI18n } from '../lib/i18n'
import { memberById, useMe } from '../lib/me'
import { Amount, Avatar, Card, CategoryIcon, ErrorState, SectionTitle, Spinner, StatusPill } from '../components/ui'
import { TaskCheck } from './Tasks'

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
    <Link to={to} className="inline-flex min-h-8 items-center gap-1 text-sm font-medium text-pine">
      {t('common.seeAll', { what })}
      <Arrow size={16} aria-hidden="true" />
    </Link>
  )
}

function InsightRow({ insight }: { insight: Insight }) {
  const { t, cat, lang } = useI18n()
  const values: Record<string, string | number> = { ...insight.values }
  if (typeof values.amount === 'number') values.amount = money(values.amount, lang, 'ILS', true)
  if (typeof values.category === 'string') values.category = cat(values.category as Category)
  if (typeof values.month === 'string' && /^\d{4}-\d{2}$/.test(values.month)) values.month = monthLabel(values.month, lang)
  const icon = {
    alert: <TbAlertTriangle className="text-danger" size={20} />,
    warn: insight.key === 'insight.categoryUp' ? <TbTrendingUp className="text-warning" size={20} /> : <TbAlertTriangle className="text-warning" size={20} />,
    good: insight.key === 'insight.categoryDown' ? <TbTrendingDown className="text-success" size={20} /> : <TbCircleCheck className="text-success" size={20} />,
    info: <TbBulb className="text-apricot-ink" size={20} />,
  }[insight.tone]
  return (
    <li>
      <Link to={insight.link} className="flex min-h-12 items-start gap-3 py-2.5">
        <span className="mt-0.5 shrink-0" aria-hidden="true">
          {icon}
        </span>
        <span className="text-[15px] leading-snug">{t((insight.key === 'insight.overdue' && insight.values.count === 1 ? 'insight.overdueOne' : insight.key) as never, values)}</span>
      </Link>
    </li>
  )
}

export function Dashboard() {
  const { t, lang } = useI18n()
  const { data: me } = useMe()
  const { data, error, loading, refresh } = useQuery<DashboardData>('/dashboard')
  const navigate = useNavigate()
  const members = me?.members ?? []
  const firstName = me?.user.name.split(' ')[0] ?? ''

  if (loading) return <Spinner label={t('common.loading')} />
  if (error || !data) return <ErrorState onRetry={refresh} />

  const toggleTask = async (id: string) => {
    setQueryData<DashboardData>('/dashboard', (d) => (d ? { ...d, tasks: { ...d.tasks, today: d.tasks.today.map((x) => (x.id === id ? { ...x, done: !x.done } : x)) } } : d!))
    await api(`/tasks/${id}/toggle`, { method: 'POST' })
    invalidate('/tasks', '/dashboard')
  }

  const m = data.money
  const connected = me?.google.gmail || me?.google.calendar

  return (
    <div className="flex flex-col gap-4">
      <div className="pt-1">
        <h1 className="text-[22px] font-semibold leading-7">
          {t(greetingKey())}
          {firstName && `, ${firstName}`}
        </h1>
        <p className="text-sm text-muted">{monthLabel(data.month, lang)}</p>
      </div>

      {!connected && (
        <Card className="flex items-center gap-3 bg-apricot-tint">
          <TbMail size={28} className="shrink-0 text-apricot-ink" aria-hidden="true" />
          <p className="flex-1 text-[15px] leading-snug">{t('dash.connect')}</p>
          <a href="/api/auth/connect?what=gmail,calendar" className="inline-flex min-h-10 items-center rounded-[12px] bg-pine px-4 text-sm font-medium text-on-pine">
            {t('dash.connectCta')}
          </a>
        </Card>
      )}

      {connected && me?.google.lastError === 'google_reconnect' && (
        <Card className="flex items-center gap-3 bg-danger-tint">
          <p className="flex-1 text-[15px] text-danger">{t('set.reconnect')}</p>
          <a href="/api/auth/connect?what=gmail,calendar" className="inline-flex min-h-10 items-center rounded-[12px] bg-pine px-4 text-sm font-medium text-on-pine">
            {t('set.connect')}
          </a>
        </Card>
      )}

      <Card as="div" className="p-0">
        <button type="button" onClick={() => navigate('/money/bills?filter=open')} className="flex w-full items-end justify-between gap-3 p-4 text-start">
          <div>
            <p className="text-sm text-muted">{t('dash.openBills')}</p>
            <Amount whole value={m.openTotal} className="text-[36px] leading-10 font-semibold" />
          </div>
          {m.overdueCount > 0 ? <StatusPill tone="danger">{t('dash.overdue', { count: m.overdueCount })}</StatusPill> : m.openCount === 0 ? <StatusPill tone="success">{t('bills.status.paid')} ✓</StatusPill> : null}
        </button>
        <div className="grid grid-cols-2 border-t border-line">
          {[
            { label: t('dash.spent'), value: m.monthSpent, to: '/money/bills' },
            { label: t('dash.expected'), value: m.monthExpected, to: '/money/fixed' },
            { label: t('dash.income'), value: m.monthIncome, to: '/money/income' },
            { label: t('dash.balance'), value: m.monthBalance, to: '/money/stats', tone: m.monthBalance < 0 ? 'text-danger' : m.monthIncome > 0 ? 'text-success' : '' },
          ].map((s, i) => (
            <Link key={s.label} to={s.to} className={cn('flex flex-col gap-0.5 p-4', i % 2 === 0 && 'border-e border-line', i < 2 && 'border-b border-line')}>
              <span className="text-xs text-muted">{s.label}</span>
              <Amount whole value={s.value} className={cn('text-[17px] font-semibold', s.tone)} />
            </Link>
          ))}
        </div>
      </Card>

      {data.allClear && (
        <Card className="flex items-center gap-3 bg-pine-tint">
          <TbCircleCheck size={26} className="shrink-0 text-success" aria-hidden="true" />
          <p className="text-[15px] font-medium text-pine">{t('dash.allClear')} 🎉</p>
        </Card>
      )}

      {data.insights.length > 0 && (
        <Card>
          <SectionTitle>{t('dash.insights')}</SectionTitle>
          <ul className="divide-y divide-line">
            {data.insights.map((i) => (
              <InsightRow key={i.id} insight={i} />
            ))}
          </ul>
        </Card>
      )}

      <Card className="px-0 pb-1">
        <div className="px-4">
          <SectionTitle action={<SeeAll to="/money/bills" what={t('money.bills')} />}>{t('dash.due')}</SectionTitle>
        </div>
        {data.due.length === 0 ? (
          <p className="px-4 pb-3 text-[15px] text-muted">{t('dash.dueEmpty')}</p>
        ) : (
          <ul className="divide-y divide-line">
            {data.due.map((d) => (
              <li key={`${d.kind}-${d.id}`}>
                <Link to={d.kind === 'reminder' ? '/more/reminders' : `/money/bills?open=${d.id}`} className="flex min-h-14 items-center gap-3 px-4 py-2.5">
                  {d.category ? <CategoryIcon category={d.category} size={36} /> : <CategoryIcon category="other" size={36} />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium">{d.title}</p>
                    <p className="text-xs text-muted">{shortDate(d.dueDate, lang, t)}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {d.amount !== null && <Amount value={d.amount} className="text-[15px] font-semibold" />}
                    {d.status !== 'later' && <StatusPill tone={d.status === 'overdue' ? 'danger' : 'warning'}>{t(`due.${d.status}`)}</StatusPill>}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="px-0 pb-1">
        <div className="px-4">
          <SectionTitle action={<SeeAll to="/tasks" what={t('nav.tasks')} />}>{t('dash.tasks')}</SectionTitle>
        </div>
        {data.tasks.today.length === 0 ? (
          <p className="px-4 pb-3 text-[15px] text-muted">{t('dash.tasksEmpty')}</p>
        ) : (
          <ul className="divide-y divide-line">
            {data.tasks.today.map((task) => (
              <li key={task.id} className="flex min-h-14 items-center gap-3 px-4 py-2">
                <TaskCheck done={task.done} onToggle={() => void toggleTask(task.id)} label={task.title} />
                <div className="min-w-0 flex-1">
                  <p className={cn('truncate text-[15px]', task.done && 'text-muted line-through')}>{task.title}</p>
                  {task.dueDate && <p className={cn('text-xs', task.dueDate < localDateOf(new Date().toISOString()) ? 'text-danger' : 'text-muted')}>{shortDate(task.dueDate, lang, t)}</p>}
                </div>
                <Avatar member={memberById(members, task.assigneeId)} size={26} />
              </li>
            ))}
          </ul>
        )}
        {data.tasks.doneThisWeek > 0 && <p className="px-4 pt-1 pb-3 text-xs text-muted">{t('dash.tasksDone', { count: data.tasks.doneThisWeek })}</p>}
      </Card>

      <Card className="px-0 pb-1">
        <div className="px-4">
          <SectionTitle action={<SeeAll to="/calendar" what={t('nav.calendar')} />}>{t('dash.events')}</SectionTitle>
        </div>
        {data.events.length === 0 ? (
          <p className="px-4 pb-3 text-[15px] text-muted">{t('dash.eventsEmpty')}</p>
        ) : (
          <ul className="divide-y divide-line">
            {data.events.map((e) => {
              const owner = memberById(members, e.ownerId)
              return (
                <li key={e.id}>
                  <Link to={`/calendar?date=${localDateOf(e.startsAt)}`} className="flex min-h-14 items-center gap-3 px-4 py-2.5">
                    <div className="w-16 shrink-0 text-xs text-muted">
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
        )}
      </Card>
    </div>
  )
}
