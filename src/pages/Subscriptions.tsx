import { useState } from 'react'
import { addDays } from '../../shared/dates'
import type { SubscriptionRow } from '../../shared/types'
import { CountAmount } from '../components/CountUp'
import { CardArt, TrendUpArt } from '../components/ListIcons'
import { Button, Card, CategoryIcon, Empty, ErrorState, Spinner } from '../components/ui'
import { api, invalidate, useQuery } from '../lib/api'
import { cn } from '../lib/cn'
import { localToday, money, monthLabel } from '../lib/format'
import { useI18n } from '../lib/i18n'

const KEY = '/subscriptions'

export function Subscriptions() {
  const { t, lang } = useI18n()
  const { data, error, loading, refresh } = useQuery<SubscriptionRow[]>(KEY)
  const [showStopped, setShowStopped] = useState(false)
  const [handled, setHandled] = useState<Record<string, 'kept' | 'task'>>({})

  if (loading) return <Spinner label={t('common.loading')} />
  if (error || !data) return <ErrorState onRetry={refresh} />
  const active = data.filter((s) => s.active)
  const stopped = data.filter((s) => !s.active)
  if (!data.length) return <Empty>{t('subs.empty')}</Empty>

  const ils = active.filter((s) => s.currency === 'ILS')
  const monthly = ils.reduce((n, s) => n + s.monthly, 0)
  const foreign = active.filter((s) => s.currency !== 'ILS')
  // Price rises first, then the priciest "still using?" questions; three at a time so it never turns into a wall
  const pending = active.filter((s) => (s.priceUp || s.askStillUsing) && !handled[s.key]).sort((a, b) => Number(!!b.priceUp) - Number(!!a.priceUp) || b.monthly - a.monthly)
  const review = pending.slice(0, 3)

  const keep = async (s: SubscriptionRow) => {
    setHandled((h) => ({ ...h, [s.key]: 'kept' }))
    await api(`${KEY}/keep`, { method: 'POST', body: { key: s.key } })
    invalidate(KEY)
  }
  const cancel = async (s: SubscriptionRow) => {
    setHandled((h) => ({ ...h, [s.key]: 'task' }))
    await api('/tasks', { method: 'POST', body: { title: t('subs.cancelTask', { provider: s.provider }), dueDate: addDays(localToday(), 7), kind: 'regular' } })
    await api(`${KEY}/keep`, { method: 'POST', body: { key: s.key } })
    invalidate(KEY, '/tasks', '/dashboard')
  }
  const cadence = (s: SubscriptionRow) => t(`subs.cadence.${s.cadence}`)

  return (
    <div className="flex flex-col gap-3">
      <Card className="flex items-center gap-4">
        <CardArt size={52} />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">{t('subs.perMonth', { count: active.length })}</p>
          <CountAmount whole value={monthly} className="block text-[28px] font-semibold leading-tight" />
          <p className="text-sm text-muted">
            {t('subs.perYear', { amount: money(monthly * 12, lang, 'ILS', true) })}
            {foreign.map((f) => ` · +${money(f.monthly, lang, f.currency, false)}`).join('')}
          </p>
        </div>
      </Card>

      {review.length > 0 && (
        <section aria-label={t('subs.review')} className="flex flex-col gap-2">
          {review.map((s) => (
            <Card key={s.key} className={cn('flex flex-col gap-3', s.priceUp ? 'bg-butter' : 'bg-lavender')}>
              <div className="flex items-start gap-3">
                {s.priceUp ? <TrendUpArt size={32} /> : <CategoryIcon category={s.category} size={32} />}
                <p className="flex-1 text-[15px] leading-snug">
                  {s.priceUp
                    ? t('subs.priceUp', { provider: s.provider, pct: s.priceUp.pct, from: money(s.priceUp.from, lang, s.currency), to: money(s.priceUp.to, lang, s.currency), since: monthLabel(s.priceUp.since.slice(0, 7), lang) })
                    : t('subs.stillUsing', { provider: s.provider, total: money(s.total12, lang, s.currency, true) })}
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" className="min-h-10 flex-1 text-sm" onClick={() => void keep(s)}>
                  {s.priceUp ? t('subs.fine') : t('subs.keep')}
                </Button>
                <Button variant="ghost" className="min-h-10 flex-1 bg-raised/70 text-sm" onClick={() => void cancel(s)}>
                  {t('subs.cancel')}
                </Button>
              </div>
            </Card>
          ))}
        </section>
      )}
      {pending.length > review.length && <p className="px-1 text-sm text-muted">{t('subs.more', { count: pending.length - review.length })}</p>}
      {Object.values(handled).includes('task') && <p className="px-1 text-sm text-pine">{t('subs.taskAdded')}</p>}

      <Card className="p-0">
        <ul className="divide-y divide-line">
          {active.map((s) => (
            <SubRow key={s.key} s={s} cadence={cadence(s)} />
          ))}
        </ul>
      </Card>

      {stopped.length > 0 && (
        <div>
          <button type="button" onClick={() => setShowStopped((v) => !v)} className="min-h-11 px-1 text-sm font-medium text-pine">
            {t(showStopped ? 'subs.hideStopped' : 'subs.showStopped', { count: stopped.length })}
          </button>
          {showStopped && (
            <Card className="p-0 opacity-80">
              <ul className="divide-y divide-line">
                {stopped.map((s) => (
                  <SubRow key={s.key} s={s} cadence={t('subs.stoppedSince', { month: monthLabel(s.last.slice(0, 7), lang, 'short') })} />
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}
      <p className="px-1 text-xs leading-relaxed text-muted">{t('subs.how')}</p>
    </div>
  )
}

function SubRow({ s, cadence }: { s: SubscriptionRow; cadence: string }) {
  const { t, lang } = useI18n()
  const prev = s.steps.length > 1 ? s.steps[s.steps.length - 2] : null
  const history = prev ? t('subs.was', { amount: money(prev.amount, lang, s.currency), month: monthLabel(s.steps[s.steps.length - 1].from.slice(0, 7), lang, 'short') }) : null
  return (
    <li className="flex min-h-[60px] items-center gap-3 px-4 py-2.5">
      <CategoryIcon category={s.category} size={36} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium">{s.provider}</p>
        <p className="truncate text-xs text-muted">
          {[cadence, s.manual && t('subs.manual'), s.isNew && t('subs.new'), s.renewsSoon && t('subs.renews', { month: monthLabel(s.next.slice(0, 7), lang, 'short') })].filter(Boolean).join(' · ')}
        </p>
        {history && <p className="truncate text-xs text-muted">{history}</p>}
      </div>
      <span dir="ltr" className="font-display tabular text-[15px] font-semibold">{money(s.amount, lang, s.currency)}</span>
    </li>
  )
}
