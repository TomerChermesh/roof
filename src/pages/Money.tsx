import { useMemo, useState } from 'react'
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'
import { TbCash, TbExternalLink, TbFileTypePdf, TbMail, TbReceipt, TbRepeat } from 'react-icons/tb'
import { CATEGORIES, type Category } from '../../shared/categories'
import type { Bill, FixedExpense, Income, Stats as StatsData, StatsPoint } from '../../shared/types'
import { InsightStrip } from '../components/InsightCard'
import { BillForm, FixedForm, IncomeForm } from '../components/forms'
import { Sheet } from '../components/Sheet'
import { SwipeRow } from '../components/Swipe'
import { Amount, Button, Card, CategoryIcon, Chip, Empty, ErrorState, ListRow, PageHeader, Segmented, Spinner, StatusPill } from '../components/ui'
import { api, invalidate, useQuery } from '../lib/api'
import { localToday, money, monthLabel, shortDate } from '../lib/format'
import { cn } from '../lib/cn'
import { useI18n } from '../lib/i18n'
import { memberById, useMe } from '../lib/me'
import { monthlyIncomeFor } from './moneyMath'
import { Subscriptions } from './Subscriptions'

type Tab = 'bills' | 'fixed' | 'income' | 'subs' | 'stats'

export function Money() {
  const { t } = useI18n()
  const loc = useLocation()
  const navigate = useNavigate()
  const tab = (loc.pathname.split('/')[2] ?? '') as Tab
  if (!['bills', 'fixed', 'income', 'subs', 'stats'].includes(tab)) return <Navigate to="/money/bills" replace />
  return (
    <div>
      <PageHeader title={t('money.title')} />
      <div className="sticky top-[calc(env(safe-area-inset-top)+56px)] z-20 -mx-4 bg-surface/95 px-4 py-1 backdrop-blur">
      <Segmented
        label={t('money.title')}
        value={tab}
        onChange={(v) => navigate(`/money/${v}`)}
        options={[
          { value: 'bills', label: t('money.bills') },
          { value: 'fixed', label: t('money.fixed') },
          { value: 'income', label: t('money.income') },
          { value: 'subs', label: t('money.subs') },
          { value: 'stats', label: t('money.stats') },
        ]}
      />
      </div>
      <div className="mt-3">
        {tab === 'bills' && <Bills />}
        {tab === 'fixed' && <Fixed />}
        {tab === 'income' && <IncomeList />}
        {tab === 'subs' && <Subscriptions />}
        {tab === 'stats' && <Stats />}
      </div>
    </div>
  )
}

// ---------- Bills ----------

function billTone(b: Bill, today: string): { tone: 'danger' | 'warning' | 'success' | 'muted' | 'pine'; key: 'due.overdue' | 'due.today' | 'bills.status.paid' | 'bills.status.autopay' | 'bills.status.open' | 'bills.status.credit' } {
  if (b.amount < 0) return { tone: 'pine', key: 'bills.status.credit' }
  if (b.status === 'paid') return { tone: 'success', key: 'bills.status.paid' }
  if (b.status === 'autopay') return { tone: 'pine', key: 'bills.status.autopay' }
  if (b.dueDate && b.dueDate < today) return { tone: 'danger', key: 'due.overdue' }
  if (b.dueDate === today) return { tone: 'warning', key: 'due.today' }
  return { tone: 'muted', key: 'bills.status.open' }
}

function Bills() {
  const { t, lang, cat } = useI18n()
  const [params, setParams] = useSearchParams()
  const { data, error, loading, refresh } = useQuery<Bill[]>('/bills')
  const filter = (params.get('filter') as 'open' | 'paid' | 'all') ?? 'all'
  const category = params.get('category') as Category | null
  const openId = params.get('open')
  const [editing, setEditing] = useState<Bill | null>(null)
  const [allMonths, setAllMonths] = useState(false)
  const today = localToday()
  const selected = openId ? data?.find((b) => b.id === openId) : undefined

  const setParam = (k: string, v: string | null) => {
    const p = new URLSearchParams(params)
    if (v) p.set(k, v)
    else p.delete(k)
    setParams(p, { replace: true })
  }

  const list = useMemo(
    () => (data ?? []).filter((b) => (filter === 'all' || (filter === 'open' ? b.status !== 'paid' : b.status === 'paid')) && (!category || b.category === category)),
    [data, filter, category],
  )
  const byMonth = useMemo(() => {
    const m = new Map<string, Bill[]>()
    for (const b of list) m.set(b.issueDate.slice(0, 7), [...(m.get(b.issueDate.slice(0, 7)) ?? []), b])
    return [...m.entries()]
  }, [list])
  const present = useMemo(() => CATEGORIES.filter((c) => data?.some((b) => b.category === c)), [data])

  const togglePaid = async (b: Bill) => {
    await api(`/bills/${b.id}/pay`, { method: 'POST', body: { paid: b.status !== 'paid' } })
    invalidate('/bills', '/dashboard', '/stats')
  }

  if (loading) return <Spinner label={t('common.loading')} />
  if (error) return <ErrorState onRetry={refresh} />

  return (
    <div className="flex flex-col gap-3">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {(['all', 'open', 'paid'] as const).map((f) => (
          <Chip key={f} active={filter === f} onClick={() => setParam('filter', f === 'all' ? null : f)}>
            {t(f === 'all' ? 'common.all' : f === 'open' ? 'bills.open' : 'bills.paid')}
          </Chip>
        ))}
        <span className="mx-1 w-px shrink-0 bg-line" aria-hidden="true" />
        {present.map((c) => (
          <Chip key={c} active={category === c} onClick={() => setParam('category', category === c ? null : c)}>
            {cat(c)}
          </Chip>
        ))}
      </div>

      {data?.length === 0 && <Empty icon={TbReceipt}>{t('bills.empty')}</Empty>}
      {data && data.length > 0 && list.length === 0 && <Empty>{t('bills.emptyFilter')}</Empty>}

      {(allMonths ? byMonth : byMonth.slice(0, 2)).map(([month, bills]) => (
        <section key={month}>
          <div className="mb-2 flex items-baseline justify-between text-sm">
            <h2 className="font-medium text-muted">{monthLabel(month, lang)}</h2>
            <Amount value={bills.filter((b) => b.currency === 'ILS').reduce((s, b) => s + b.amount, 0)} className="text-muted" />
          </div>
          <Card as="div" className="p-0">
            <ul className="divide-y divide-line">
              {bills.map((b) => {
                const s = billTone(b, today)
                return (
                  <li key={b.id}>
                    <SwipeRow onSwipe={() => void togglePaid(b)} label={b.status === 'paid' ? t('bills.status.open') : t('bills.status.paid')} tone={b.status === 'paid' ? 'pine' : 'success'}>
                    <ListRow onClick={() => setParam('open', b.id)} className="min-h-16">
                      <CategoryIcon category={b.category} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-medium">{b.provider}</p>
                        <p className="truncate text-xs text-muted">
                          {cat(b.category)} · {b.dueDate && b.status !== 'paid' ? t('bills.due', { date: shortDate(b.dueDate, lang, t) }) : shortDate(b.issueDate, lang, t)}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        {b.amountStatus === 'pending' ? (
                          <span className="text-xs text-muted">{t('bills.amountPending')}</span>
                        ) : b.amountStatus === 'missing' ? (
                          <span className="text-xs font-medium text-danger">{t('bills.amountMissing')}</span>
                        ) : (
                          <Amount value={b.amount} currency={b.currency} className={cn('text-[16px] font-semibold', b.amountStatus === 'guess' && 'text-muted', b.amount < 0 && 'text-pine')} />
                        )}
                        <StatusPill tone={s.tone}>{t(s.key)}</StatusPill>
                      </div>
                    </ListRow>
                    </SwipeRow>
                  </li>
                )
              })}
            </ul>
          </Card>
        </section>
      ))}

      {!allMonths && byMonth.length > 2 && (
        <Button variant="secondary" onClick={() => setAllMonths(true)}>
          {t('bills.olderMonths', { count: byMonth.length - 2 })}
        </Button>
      )}

      <Sheet open={Boolean(selected) && !editing} onClose={() => setParam('open', null)} title={selected?.provider ?? ''}>
        {selected && (
          <div className="flex flex-col gap-4 pb-6">
            <div className="flex items-center gap-3">
              <CategoryIcon category={selected.category} size={48} />
              <div>
                <Amount value={selected.amount} currency={selected.currency} className={cn('text-[28px] font-semibold', selected.amount < 0 && 'text-pine')} />
                <p className="text-sm text-muted">{cat(selected.category)}</p>
              </div>
              <span className="ms-auto">
                <StatusPill tone={billTone(selected, today).tone}>{t(billTone(selected, today).key)}</StatusPill>
              </span>
            </div>
            {(selected.amountStatus === 'guess' || selected.amountStatus === 'missing') && (
              <p className="rounded-[14px] bg-warning-tint px-3 py-2 text-sm text-warning">{t(selected.amountStatus === 'guess' ? 'bills.amountGuess' : 'bills.amountMissing')}</p>
            )}
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[15px]">
              <dt className="text-muted">{t('f.issueDate')}</dt>
              <dd>{shortDate(selected.issueDate, lang, t)}</dd>
              {selected.dueDate && (
                <>
                  <dt className="text-muted">{t('f.dueDate')}</dt>
                  <dd>{shortDate(selected.dueDate, lang, t)}</dd>
                </>
              )}
              {selected.periodStart && selected.periodEnd && (
                <>
                  <dt className="text-muted">{t('bills.periodLabel')}</dt>
                  <dd dir="ltr" className="text-end rtl:text-right">
                    {shortDate(selected.periodStart, lang, t)} – {shortDate(selected.periodEnd, lang, t)}
                  </dd>
                </>
              )}
              {selected.title && (
                <>
                  <dt className="text-muted">{t('f.title')}</dt>
                  <dd className="break-words">{selected.title}</dd>
                </>
              )}
              {selected.note && (
                <>
                  <dt className="text-muted">{t('f.note')}</dt>
                  <dd className="break-words">{selected.note}</dd>
                </>
              )}
            </dl>
            {selected.hasPdf && (
              <a href={`/api/bills/${selected.id}/pdf`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-[15px] font-medium text-pine">
                <TbFileTypePdf size={20} aria-hidden="true" />
                {t('bills.openPdf')}
              </a>
            )}
            {selected.source === 'gmail' && selected.sourceRef?.startsWith('gmail:') && (
              <a
                href={`https://mail.google.com/mail/u/0/#all/${selected.sourceRef.slice(6)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 text-[15px] font-medium text-pine"
              >
                <TbMail size={20} aria-hidden="true" />
                {t('bills.openInGmail')}
                <TbExternalLink size={16} aria-hidden="true" />
              </a>
            )}
            <div className="flex gap-2">
              {selected.amount < 0 ? (
                <p className="flex-1 self-center text-sm text-muted">{t('bills.creditNote')}</p>
              ) : (
                <Button className="flex-1" variant={selected.status === 'paid' ? 'secondary' : 'primary'} onClick={() => void togglePaid(selected)}>
                  {selected.status === 'paid' ? t('bills.markOpen') : t('bills.markPaid')}
                </Button>
              )}
              <Button variant="secondary" onClick={() => setEditing(selected)}>
                {t('common.edit')}
              </Button>
            </div>
          </div>
        )}
      </Sheet>

      <Sheet open={Boolean(editing)} onClose={() => setEditing(null)} title={t('bills.edit')}>
        {editing && (
          <BillForm
            key={editing.id}
            initial={editing}
            onDone={() => {
              setEditing(null)
              setParam('open', null)
            }}
          />
        )}
      </Sheet>
    </div>
  )
}

// ---------- Fixed expenses ----------

function Fixed() {
  const { t, lang, cat } = useI18n()
  const { data, error, loading, refresh } = useQuery<FixedExpense[]>('/fixed')
  const [editing, setEditing] = useState<FixedExpense | null>(null)
  const navigate = useNavigate()
  const month = localToday().slice(0, 7)

  const active = (data ?? []).filter((f) => f.active && f.startMonth <= month && (!f.endMonth || f.endMonth >= month))
  const total = active.reduce((s, f) => s + f.monthlyAmount, 0)
  const byCat = CATEGORIES.map((c) => ({ c, items: (data ?? []).filter((f) => f.category === c) })).filter((g) => g.items.length)

  if (loading) return <Spinner label={t('common.loading')} />
  if (error) return <ErrorState onRetry={refresh} />

  return (
    <div className="flex flex-col gap-3">
      <Card className="flex items-center justify-between bg-pine-tint">
        <span className="text-sm text-pine">{t('fixed.total')}</span>
        <Amount whole value={total} className="text-[22px] font-semibold text-pine" />
      </Card>
      {data?.length === 0 && <Empty icon={TbRepeat}>{t('fixed.empty')}</Empty>}
      {byCat.map(({ c, items }) => (
        <section key={c}>
          <h2 className="mb-2 text-sm font-medium text-muted">{cat(c)}</h2>
          <Card as="div" className="p-0">
            <ul className="divide-y divide-line">
              {items.map((f) => {
                const ended = f.endMonth !== null && f.endMonth < month
                return (
                  <li key={f.id}>
                    <ListRow onClick={() => setEditing(f)} className={cn('min-h-16', (!f.active || ended) && 'opacity-60')}>
                      <CategoryIcon category={f.category} />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 truncate text-[15px] font-medium">
                          {f.name}
                          {f.fromEmail && <TbMail size={14} className="shrink-0 text-muted" aria-label={t('bills.fromEmail')} />}
                        </p>
                        <p className="truncate text-xs text-muted">
                          {t(`fixed.freq.${f.frequency}`)}
                          {f.averageAmount !== null && ` · ${t('fixed.avg', { amount: money(f.averageAmount, lang, 'ILS', true) })}`}
                          {f.endMonth && ` · ${t('fixed.until', { month: monthLabel(f.endMonth, lang, 'short') })}`}
                          {!f.active && ` · ${t('fixed.paused')}`}
                        </p>
                      </div>
                      <div className="text-end">
                        <Amount whole value={f.monthlyAmount} className="text-[15px] font-semibold" />
                        <p className="text-xs text-muted">{t('fixed.monthly')}</p>
                      </div>
                    </ListRow>
                  </li>
                )
              })}
            </ul>
          </Card>
        </section>
      ))}
      <Sheet open={Boolean(editing)} onClose={() => setEditing(null)} title={t('fixed.edit')}>
        {editing && (
          <>
            {editing.lastBillDate && (
              <button
                type="button"
                className="mb-3 text-sm font-medium text-pine"
                onClick={() => {
                  setEditing(null)
                  navigate(`/money/bills?category=${editing.category}`)
                }}
              >
                {t('fixed.bills')} · {t('fixed.last', { date: shortDate(editing.lastBillDate, lang, t) })}
              </button>
            )}
            <FixedForm key={editing.id} initial={editing} onDone={() => setEditing(null)} />
          </>
        )}
      </Sheet>
    </div>
  )
}

// ---------- Income ----------

function IncomeList() {
  const { t, lang } = useI18n()
  const { data: me } = useMe()
  const { data, error, loading, refresh } = useQuery<Income[]>('/incomes')
  const [editing, setEditing] = useState<Income | null>(null)
  const month = localToday().slice(0, 7)

  if (loading) return <Spinner label={t('common.loading')} />
  if (error) return <ErrorState onRetry={refresh} />

  return (
    <div className="flex flex-col gap-3">
      <Card className="flex items-center justify-between bg-pine-tint">
        <span className="text-sm text-pine">{t('income.total')}</span>
        <Amount whole value={monthlyIncomeFor(data ?? [], month)} className="text-[22px] font-semibold text-pine" />
      </Card>
      {data?.length === 0 && <Empty icon={TbCash}>{t('income.empty')}</Empty>}
      {data && data.length > 0 && (
        <Card as="div" className="p-0">
          <ul className="divide-y divide-line">
            {data.map((i) => {
              const ended = i.frequency === 'monthly' ? i.endMonth !== null && i.endMonth < month : i.startMonth < month
              const who = memberById(me?.members ?? [], i.memberId)
              return (
                <li key={i.id}>
                  <ListRow onClick={() => setEditing(i)} className={cn('min-h-16', ended && 'opacity-60')}>
                    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-pine-tint text-success" aria-hidden="true">
                      <TbCash size={20} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium">{i.name}</p>
                      <p className="truncate text-xs text-muted">
                        {i.frequency === 'once'
                          ? t('income.once', { month: monthLabel(i.startMonth, lang, 'short') })
                          : ended
                            ? t('income.ended')
                            : i.endMonth
                              ? t('income.until', { month: monthLabel(i.endMonth, lang, 'short') })
                              : t('income.forever')}
                        {who && ` · ${who.name.split(' ')[0]}`}
                      </p>
                    </div>
                    <Amount value={i.amount} className="text-[15px] font-semibold text-success" />
                  </ListRow>
                </li>
              )
            })}
          </ul>
        </Card>
      )}
      <Sheet open={Boolean(editing)} onClose={() => setEditing(null)} title={t('income.edit')}>
        {editing && <IncomeForm key={editing.id} initial={editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </div>
  )
}

// ---------- Stats ----------

type Range = 6 | 12 | 24

function Stats() {
  const { t, lang, cat } = useI18n()
  const [params] = useSearchParams()
  const { data, error, loading, refresh } = useQuery<StatsData>('/stats')
  const [focus, setFocus] = useState<Category | null>((params.get('category') as Category) ?? null)
  const [range, setRange] = useState<Range>(12)
  const [picked, setPicked] = useState<string | null>(null)

  if (loading) return <Spinner label={t('common.loading')} />
  if (error || !data) return <ErrorState onRetry={refresh} />
  if (data.categories.length === 0) return <Empty>{t('stats.empty')}</Empty>

  // Offer two years only once there is more than one
  const longHistory = data.firstMonth !== null && data.firstMonth < data.months[12].month
  const ranges: Range[] = longHistory ? [6, 12, 24] : [6, 12]
  const shown = data.months.slice(-(longHistory ? range : Math.min(range, 12)))
  const values = shown.map((m) => (focus ? (m.byCategory[focus] ?? 0) : m.total))
  const max = Math.max(1, ...values)
  const pickedMonth = shown.find((m) => m.month === picked) ?? shown[shown.length - 1]
  const pickedValue = focus ? (pickedMonth.byCategory[focus] ?? 0) : pickedMonth.total
  const rangeTotal = values.reduce((s, v) => s + v, 0)
  const order = data.categories.map((c) => c.category)
  const grand = data.categories.reduce((s, c) => s + c.total, 0)
  const insights = focus ? data.insights.filter((i) => i.values.category === focus || !i.values.category) : data.insights

  return (
    <div className="flex flex-col gap-4">
      <InsightStrip insights={insights} />

      <Card>
        <div className="mb-1 flex items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-[18px] font-semibold">{focus ? cat(focus) : t('stats.title')}</h2>
            <p className="text-xs text-muted">{t('stats.rangeTotal', { amount: money(rangeTotal, lang, 'ILS', true) })}</p>
          </div>
          <div className="text-end">
            <p className="text-xs text-muted">{monthLabel(pickedMonth.month, lang)}</p>
            <Amount whole value={pickedValue} className="text-[18px] font-semibold" />
          </div>
        </div>
        <div className="mb-3 flex gap-1.5" role="group" aria-label={t('stats.range')}>
          {ranges.map((r) => (
            <Chip key={r} active={range === r || (!longHistory && r === 12 && range === 24)} onClick={() => setRange(r)}>
              {t('stats.months', { n: r })}
            </Chip>
          ))}
        </div>
        <div className={cn('flex h-40 items-end', shown.length > 12 ? 'gap-[3px]' : 'gap-1.5')} dir="ltr" role="list" aria-label={t('stats.title')}>
          {shown.map((m, i) => {
            const v = values[i]
            const active = m.month === pickedMonth.month
            const parts = focus ? [[focus, v] as const] : order.map((c) => [c, m.byCategory[c] ?? 0] as const).filter(([, x]) => x > 0)
            return (
              <button
                key={m.month}
                type="button"
                role="listitem"
                onClick={() => setPicked(m.month)}
                aria-label={`${monthLabel(m.month, lang)}: ${money(v, lang)}`}
                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
              >
                <span
                  className={cn('flex w-full flex-col-reverse overflow-hidden rounded-[6px] transition-[height]', active ? 'opacity-100 ring-2 ring-apricot ring-offset-1 ring-offset-raised' : 'opacity-85')}
                  style={{ height: `${Math.max(v ? 4 : 2, (v / max) * 100)}%`, background: v ? undefined : 'var(--line)' }}
                >
                  {parts.map(([c, x]) => (
                    <span key={c} style={{ flexBasis: `${(x / Math.max(1, v)) * 100}%`, background: `var(--cat-${c})` }} />
                  ))}
                </span>
                <span className={cn('text-[10px]', active ? 'font-semibold text-ink' : 'text-muted', shown.length > 12 && i % 2 === 1 && 'invisible')}>
                  {monthLabel(m.month, lang, 'short').slice(0, 3)}
                </span>
              </button>
            )
          })}
        </div>
        {!focus && pickedValue > 0 && (
          <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
            {order
              .filter((c) => pickedMonth.byCategory[c])
              .map((c) => (
                <li key={c} className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full" style={{ background: `var(--cat-${c})` }} aria-hidden="true" />
                  {cat(c)} {money(pickedMonth.byCategory[c] ?? 0, lang, 'ILS', true)}
                </li>
              ))}
          </ul>
        )}
      </Card>

      {focus && <BillByBill category={focus} points={data.series[focus] ?? []} yoy={data.categories.find((c) => c.category === focus)?.yoyPct ?? null} />}

      <Card className="px-0">
        <div className="mb-1 flex items-center justify-between px-4">
          <h2 className="font-display text-[17px] font-semibold">{t('stats.byCategory')}</h2>
          {focus && (
            <button type="button" className="text-sm font-medium text-pine" onClick={() => setFocus(null)}>
              {t('common.all')}
            </button>
          )}
        </div>
        <ul>
          {data.categories.map((c) => (
            <li key={c.category}>
              <button type="button" onClick={() => setFocus(focus === c.category ? null : c.category)} aria-pressed={focus === c.category} className={cn('flex w-full flex-col gap-1.5 px-4 py-3 text-start', focus === c.category && 'bg-sunken')}>
                <div className="flex items-center gap-3">
                  <CategoryIcon category={c.category} size={32} />
                  <span className="flex-1 text-[15px] font-medium">{cat(c.category)}</span>
                  {c.yoyPct !== null && Math.abs(c.yoyPct) >= 5 && (
                    <span className={cn('text-xs font-semibold', c.yoyPct > 0 ? 'text-warning' : 'text-success')} title={t('stats.vsYear')}>
                      {c.yoyPct > 0 ? '▲' : '▼'} {Math.abs(c.yoyPct)}%
                    </span>
                  )}
                  <Amount whole value={c.total} className="text-[15px] font-semibold" />
                </div>
                <div className="ms-11 h-1.5 overflow-hidden rounded-full bg-sunken">
                  <div className="h-full rounded-full" style={{ width: `${(c.total / grand) * 100}%`, background: `var(--cat-${c.category})` }} />
                </div>
                <p className="ms-11 text-xs text-muted">
                  {t('stats.avg')} {money(c.average, lang, 'ILS', true)} · {t('stats.last')} {money(c.last, lang, 'ILS', true)} · {t('stats.count', { count: c.count })}
                </p>
              </button>
            </li>
          ))}
        </ul>
      </Card>

      {data.yearSubscriptions > 0 && (
        <Card className="flex items-center justify-between">
          <span className="text-[15px]">{t('stats.subs')}</span>
          <Amount whole value={data.yearSubscriptions} className="text-[17px] font-semibold" />
        </Card>
      )}
    </div>
  )
}

/** Each bill of one category in order, against its own average: the way a bill's trend is read. */
function BillByBill({ category, points, yoy }: { category: Category; points: StatsPoint[]; yoy: number | null }) {
  const { t, lang } = useI18n()
  const recent = points.slice(-12)
  if (recent.length < 2) return null
  const amounts = recent.map((p) => p.amount)
  const avg = amounts.reduce((s, a) => s + a, 0) / amounts.length
  const max = Math.max(...amounts)
  const high = recent.reduce((a, b) => (b.amount > a.amount ? b : a))
  const low = recent.reduce((a, b) => (b.amount < a.amount ? b : a))
  return (
    <Card>
      <h2 className="mb-3 font-display text-[17px] font-semibold">{t('stats.perBill')}</h2>
      <div className="relative flex h-32 items-end gap-1.5" dir="ltr">
        <span className="pointer-events-none absolute inset-x-0 border-t border-dashed border-muted/60" style={{ bottom: `calc(${(avg / max) * 100}% * (128 - 18) / 128 + 18px)` }} aria-hidden="true" />
        {recent.map((p) => (
          <div key={p.date + p.amount} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${shortDate(p.date, lang, t)} · ${money(p.amount, lang)}`}>
            <span className="w-full rounded-[6px]" style={{ height: `calc(${(p.amount / max) * 100}% - 18px)`, minHeight: 4, background: `var(--cat-${category})` }} />
            <span className="text-[10px] text-muted">{monthLabel(p.date.slice(0, 7), lang, 'short').slice(0, 3)}</span>
          </div>
        ))}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <div>
          <dt className="text-xs text-muted">{t('stats.avgBill')}</dt>
          <dd className="font-semibold">{money(Math.round(avg), lang, 'ILS', true)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">{t('stats.vsYear')}</dt>
          <dd className={cn('font-semibold', yoy !== null && (yoy > 0 ? 'text-warning' : 'text-success'))}>{yoy === null ? '—' : `${yoy > 0 ? '+' : ''}${yoy}%`}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">{t('stats.high')}</dt>
          <dd className="font-semibold">
            {money(high.amount, lang, 'ILS', true)} <span className="text-xs font-normal text-muted">{monthLabel(high.date.slice(0, 7), lang, 'short')}</span>
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted">{t('stats.low')}</dt>
          <dd className="font-semibold">
            {money(low.amount, lang, 'ILS', true)} <span className="text-xs font-normal text-muted">{monthLabel(low.date.slice(0, 7), lang, 'short')}</span>
          </dd>
        </div>
      </dl>
    </Card>
  )
}
