import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, Ref, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import type { IconType } from 'react-icons'
import { TbReceipt } from 'react-icons/tb'
import type { Category } from '../../shared/categories'
import type { Member } from '../../shared/types'
import { money } from '../lib/format'
import { CATEGORY_ICON } from '../lib/categoryIcons'
import { cn } from '../lib/cn'
import { useI18n } from '../lib/i18n'


export function CategoryIcon({ category, size = 40 }: { category: Category; size?: number }) {
  const Icon = CATEGORY_ICON[category] ?? TbReceipt
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full"
      style={{ width: size, height: size, color: `var(--cat-${category})`, background: `color-mix(in srgb, var(--cat-${category}) 18%, var(--surface-raised))` }}
      aria-hidden="true"
    >
      <Icon size={size * 0.5} strokeWidth={1.75} />
    </span>
  )
}

export function Amount({ value, className, currency, whole }: { value: number; className?: string; currency?: string; whole?: boolean }) {
  const { lang } = useI18n()
  return (
    <span className={cn('font-display tabular whitespace-nowrap', className)} dir="ltr">
      {money(value, lang, currency, whole)}
    </span>
  )
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-solid' | 'accent'
export function Button({ variant = 'primary', className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; ref?: Ref<HTMLButtonElement> }) {
  const styles: Record<ButtonVariant, string> = {
    primary: 'bg-pine text-on-pine',
    secondary: 'bg-raised text-ink border border-line',
    ghost: 'text-pine',
    danger: 'bg-danger-tint text-danger',
    'danger-solid': 'bg-danger text-white',
    accent: 'bg-apricot text-on-apricot',
  }
  return (
    <button
      type="button"
      {...rest}
      className={cn('inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-medium transition-opacity disabled:opacity-50 active:opacity-80', styles[variant], className)}
    >
      {children}
    </button>
  )
}

export function IconButton({ label, children, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label} {...rest} className={cn('inline-flex size-11 items-center justify-center rounded-full text-ink active:bg-sunken', className)}>
      {children}
    </button>
  )
}

export function Card({ children, className, as: As = 'section' }: { children: ReactNode; className?: string; as?: 'section' | 'div' | 'article' }) {
  // 'p-0' is for cards that hold a list edge to edge; Tailwind can't tell which padding wins, so drop the default
  const flush = /(^|\s)!?p-0(\s|$)/.test(className ?? '')
  return <As className={cn('card', flush ? 'overflow-hidden' : 'p-4', className)}>{children}</As>
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2 flex min-h-8 items-center justify-between gap-2">
      <h2 className="font-display text-[18px] font-semibold">{children}</h2>
      {action}
    </div>
  )
}

export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium text-muted">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-muted">{hint}</p>}
      {error && (
        <p className="text-xs text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

const control = 'min-h-11 w-full rounded-[12px] border border-line bg-sunken px-3 text-ink placeholder:text-muted/70 focus:border-pine focus:outline-none'

export function Input(props: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  return <input {...props} className={cn(control, props.className)} />
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...props} className={cn(control, 'py-2.5', props.className)} />
}

export function Select({ children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...props} className={cn(control, 'appearance-none bg-[length:16px] pe-8', props.className)}>
      {children}
    </select>
  )
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 rounded-full bg-sunken p-1">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          type="button"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn('min-h-9 flex-1 rounded-full px-2 text-sm font-medium whitespace-nowrap transition-colors', value === o.value ? 'bg-raised text-ink shadow-[0_2px_8px_rgba(43,58,53,0.08)] font-semibold' : 'text-muted')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Chip({ active, children, onClick }: { active?: boolean; children: ReactNode; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className={cn('min-h-9 shrink-0 rounded-full px-3.5 text-sm', active ? 'bg-pine-tint font-semibold text-pine' : 'bg-raised text-muted shadow-[0_2px_8px_rgba(240,138,93,0.08)]')}>
      {children}
    </button>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={cn('relative h-7 w-12 shrink-0 rounded-full transition-colors', checked ? 'bg-pine' : 'bg-line')}>
      <span className={cn('absolute top-1 size-5 rounded-full bg-white shadow transition-all', checked ? 'start-6' : 'start-1')} />
    </button>
  )
}

export function Empty({ icon: Icon, children, action }: { icon?: IconType; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-10 text-center text-muted">
      {Icon && <Icon size={36} strokeWidth={1.5} aria-hidden="true" />}
      <p className="max-w-[30ch] text-[15px] leading-relaxed">{children}</p>
      {action}
    </div>
  )
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex justify-center py-10" role="status" aria-label={label}>
      <span className="animate-spin-slow size-6 rounded-full border-2 border-line border-t-pine" />
    </div>
  )
}

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  const { t } = useI18n()
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-center text-muted">
      <p>{t('common.error')}</p>
      <Button variant="secondary" onClick={onRetry}>
        {t('common.retry')}
      </Button>
    </div>
  )
}

export function Avatar({ member, size = 28 }: { member: Pick<Member, 'name' | 'picture' | 'color'> | undefined; size?: number }) {
  if (!member) return null
  const initial = member.name.trim().charAt(0)
  const color = member.color === 'pine' || member.color === 'apricot' ? `var(--${member.color})` : `var(--cat-${member.color})`
  return member.picture ? (
    <img src={member.picture} alt="" referrerPolicy="no-referrer" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span className="inline-flex shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white" style={{ width: size, height: size, background: color, fontSize: size * 0.42 }} aria-hidden="true">
      {initial}
    </span>
  )
}

export function StatusPill({ tone, children }: { tone: 'danger' | 'warning' | 'success' | 'muted' | 'pine'; children: ReactNode }) {
  const styles = {
    danger: 'text-danger',
    warning: 'text-warning',
    success: 'text-success',
    muted: 'text-muted',
    pine: 'text-pine',
  }
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap', styles[tone])}>
      <span className="size-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
      {children}
    </span>
  )
}

export function PageHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h1 className="font-display text-[26px] leading-8 font-semibold">{title}</h1>
      {action}
    </div>
  )
}

export function ListRow({ children, onClick, className }: { children: ReactNode; onClick?: () => void; className?: string }) {
  const cls = cn('flex w-full items-center gap-3 px-4 py-3 text-start', onClick && 'active:bg-sunken', className)
  return onClick ? (
    <button type="button" onClick={onClick} className={cls}>
      {children}
    </button>
  ) : (
    <div className={cls}>{children}</div>
  )
}
