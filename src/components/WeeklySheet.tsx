import { Link } from 'react-router'
import type { WeeklyItem, WeeklySummary } from '../../shared/types'
import { useQuery } from '../lib/api'
import { cn } from '../lib/cn'
import { money, shortDate } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { CountAmount, CountNumber } from './CountUp'
import { CalendarArt, ChecklistArt, ReceiptArt, RenewArt, SunriseArt, TrendUpArt } from './ListIcons'
import { Sheet } from './Sheet'
import { Button, Spinner } from './ui'

const ITEM_ART: Record<WeeklyItem['kind'], (p: { size?: number }) => React.ReactElement> = { bill: ReceiptArt, task: ChecklistArt, event: CalendarArt, renewal: RenewArt }
const ITEM_LINK: Record<WeeklyItem['kind'], string> = { bill: '/money/bills?filter=open', task: '/tasks', event: '/calendar', renewal: '/tasks' }

export function WeeklySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n()
  return (
    <Sheet open={open} onClose={onClose} title={t('weekly.title')}>
      {open && <WeeklyBody onClose={onClose} />}
    </Sheet>
  )
}

function WeeklyBody({ onClose }: { onClose: () => void }) {
  const { t, lang } = useI18n()
  const { data, loading } = useQuery<WeeklySummary>('/weekly')
  if (loading || !data) return <Spinner label={t('common.loading')} />
  const { ahead, past } = data
  const range = `${new Date(`${data.weekStart}T12:00:00Z`).toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'short' })} – ${new Date(`${data.weekEnd}T12:00:00Z`).toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'short' })}`
  const quiet = !ahead.billsCount && !ahead.tasksCount && !ahead.eventsCount

  return (
    <div className="flex flex-col gap-4 pb-4">
      <div className="flex items-center gap-3">
        <SunriseArt size={44} />
        <div>
          <p className="text-sm text-muted">{range}</p>
          <p className="text-[17px] leading-snug">{quiet ? t('weekly.quiet') : t('weekly.lead')}</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Link to="/money/bills?filter=open" onClick={onClose} className="flex min-h-[84px] flex-col justify-center gap-1 rounded-[20px] bg-apricot-tint px-2 py-3 text-center">
          <CountAmount whole value={ahead.billsTotal} className="text-[19px] font-semibold" />
          <span className="text-xs text-ink/70">{t('weekly.bills', { count: ahead.billsCount })}</span>
        </Link>
        <Link to="/tasks" onClick={onClose} className="flex min-h-[84px] flex-col justify-center gap-1 rounded-[20px] bg-pine-tint px-2 py-3 text-center">
          <CountNumber value={ahead.tasksCount} className="font-display text-[22px] font-semibold" />
          <span className="text-xs text-ink/70">{t('weekly.tasks')}</span>
        </Link>
        <Link to="/calendar" onClick={onClose} className="flex min-h-[84px] flex-col justify-center gap-1 rounded-[20px] bg-sky px-2 py-3 text-center">
          <CountNumber value={ahead.eventsCount} className="font-display text-[22px] font-semibold" />
          <span className="text-xs text-ink/70">{t('weekly.events')}</span>
        </Link>
      </div>

      {(ahead.overdueCount > 0 || ahead.shoppingCount > 0 || data.priceUps.length > 0) && (
        <ul className="flex flex-col gap-1.5 text-sm">
          {ahead.overdueCount > 0 && <li className="rounded-[14px] bg-danger/10 px-3 py-2 text-danger">{t(ahead.overdueCount === 1 ? 'weekly.overdueOne' : 'weekly.overdue', { count: ahead.overdueCount })}</li>}
          {data.priceUps.map((p) => (
            <li key={p.provider}>
              <Link to="/money/subs" onClick={onClose} className="flex items-center gap-2 rounded-[14px] bg-butter px-3 py-2">
                <TrendUpArt size={22} />
                {t('weekly.priceUp', { provider: p.provider, pct: p.pct })}
              </Link>
            </li>
          ))}
          {ahead.shoppingCount > 0 && (
            <li>
              <Link to="/tasks/shopping" onClick={onClose} className="block rounded-[14px] bg-sunken px-3 py-2">
                {t('dash.shopping', { count: ahead.shoppingCount })}
              </Link>
            </li>
          )}
        </ul>
      )}

      {ahead.items.length > 0 && (
        <section aria-label={t('weekly.ahead')}>
          <h3 className="mb-1 text-xs font-semibold text-muted">{t('weekly.ahead')}</h3>
          <ul className="divide-y divide-line">
            {ahead.items.map((i) => {
              const Art = ITEM_ART[i.kind]
              return (
                <li key={`${i.kind}-${i.id}`}>
                  <Link to={ITEM_LINK[i.kind]} onClick={onClose} className="flex min-h-12 items-center gap-3 py-1.5">
                    <Art size={26} />
                    <span className="min-w-0 flex-1 truncate text-[15px]">{i.title}</span>
                    {i.amount != null && <span dir="ltr" className="font-display tabular text-sm">{money(i.amount, lang, 'ILS', true)}</span>}
                    <span className="flex w-20 shrink-0 flex-col items-end text-xs leading-tight text-muted">
                      <span>{shortDate(i.date, lang, t)}</span>
                      {i.kind === 'event' && i.time && <span dir="ltr">{i.time}</span>}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <section aria-label={t('weekly.past')} className="rounded-[20px] bg-sunken p-3">
        <h3 className="mb-2 text-xs font-semibold text-muted">{t('weekly.past')}</h3>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div>
            <CountAmount whole value={past.paidTotal} className="block text-[17px] font-semibold" />
            <span className="text-xs text-muted">{t('weekly.paid', { count: past.paidCount })}</span>
          </div>
          <div>
            <CountNumber value={past.newBillsCount} className="font-display block text-[19px] font-semibold" />
            <span className="text-xs text-muted">{t('weekly.newBills')}</span>
          </div>
          <div>
            <CountNumber value={past.tasksDone} className="font-display block text-[19px] font-semibold" />
            <span className="text-xs text-muted">{t('weekly.done')}</span>
          </div>
        </div>
        {past.topDoer && past.tasksDone > 1 && <p className={cn('mt-2 text-center text-sm')}>{t('weekly.topDoer', { name: past.topDoer.name.split(' ')[0], count: past.topDoer.count })}</p>}
      </section>

      <Button onClick={onClose}>{t('weekly.go')}</Button>
    </div>
  )
}
