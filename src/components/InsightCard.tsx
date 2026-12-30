import { Link } from 'react-router'
import { TbAlertTriangle, TbBulb, TbCircleCheck, TbTrendingDown, TbTrendingUp } from 'react-icons/tb'
import type { Category } from '../../shared/categories'
import type { Insight } from '../../shared/types'
import { cn } from '../lib/cn'
import { money, monthLabel } from '../lib/format'
import { useI18n } from '../lib/i18n'

const UP = new Set(['insight.categoryUp', 'stats.ins.yearUp', 'stats.ins.yoyUp'])
const DOWN = new Set(['insight.categoryDown', 'stats.ins.yearDown', 'stats.ins.yoyDown'])

const TONE_STYLE: Record<Insight['tone'], string> = {
  alert: 'bg-danger-tint',
  warn: 'bg-warning-tint',
  good: 'bg-pine-tint',
  info: 'bg-apricot-tint',
}

export function InsightCard({ insight }: { insight: Insight }) {
  const { t, cat, lang } = useI18n()
  const values: Record<string, string | number> = { ...insight.values }
  if (typeof values.amount === 'number') values.amount = money(values.amount, lang, 'ILS', true)
  if (typeof values.category === 'string') values.category = cat(values.category as Category)
  if (typeof values.month === 'string' && /^\d{4}-\d{2}$/.test(values.month)) values.month = monthLabel(values.month, lang)
  const icon = {
    alert: <TbAlertTriangle className="text-danger" size={22} />,
    warn: UP.has(insight.key) ? <TbTrendingUp className="text-warning" size={22} /> : <TbAlertTriangle className="text-warning" size={22} />,
    good: DOWN.has(insight.key) ? <TbTrendingDown className="text-success" size={22} /> : <TbCircleCheck className="text-success" size={22} />,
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


/** A row of insight cards that scrolls sideways, so it never pushes the page down. */
export function InsightStrip({ insights }: { insights: Insight[] }) {
  if (!insights.length) return null
  return (
    <div className="-mx-4 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
      {insights.map((i) => (
        <InsightCard key={i.id} insight={i} />
      ))}
    </div>
  )
}
