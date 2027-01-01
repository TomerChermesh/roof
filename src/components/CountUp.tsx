import { useCountUp } from '../lib/countUp'
import { money } from '../lib/format'
import { cn } from '../lib/cn'
import { useI18n } from '../lib/i18n'

export function CountNumber({ value, className }: { value: number; className?: string }) {
  const v = useCountUp(value)
  return <span className={cn('tabular', className)}>{Math.round(v).toLocaleString()}</span>
}

/** An amount in agorot (or cents) that counts up, in the same format as Amount. */
export function CountAmount({ value, className, currency, whole }: { value: number; className?: string; currency?: string; whole?: boolean }) {
  const { lang } = useI18n()
  const v = useCountUp(value)
  return (
    <span className={cn('font-display tabular whitespace-nowrap', className)} dir="ltr" aria-label={money(value, lang, currency, whole)}>
      {money(Math.round(v), lang, currency, whole)}
    </span>
  )
}
