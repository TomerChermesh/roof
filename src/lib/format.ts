import { addDays, daysBetween } from '../../shared/dates'
import type { Lang } from '../../shared/types'

const locale = (lang: Lang) => (lang === 'he' ? 'he-IL' : 'en-IL')

/** Agorot → "₪1,240" (no decimals unless there are agorot). */
export function money(agorot: number, lang: Lang, currency = 'ILS', whole = false): string {
  const value = whole ? Math.round(agorot / 100) : agorot / 100
  return new Intl.NumberFormat(locale(lang), {
    style: 'currency',
    currency,
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value)
}

export function localToday(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function shortDate(date: string, lang: Lang, t: (k: 'common.today' | 'common.tomorrow' | 'common.yesterday') => string): string {
  const today = localToday()
  if (date === today) return t('common.today')
  if (date === addDays(today, 1)) return t('common.tomorrow')
  if (date === addDays(today, -1)) return t('common.yesterday')
  const d = new Date(date + 'T12:00:00')
  const diff = Math.abs(daysBetween(today, date))
  return new Intl.DateTimeFormat(locale(lang), diff < 7 ? { weekday: 'short', day: 'numeric', month: 'numeric' } : { day: 'numeric', month: 'short', year: diff < 300 ? undefined : '2-digit' }).format(d)
}

export function monthLabel(month: string, lang: Lang, style: 'long' | 'short' = 'long'): string {
  return new Intl.DateTimeFormat(locale(lang), { month: style, year: style === 'long' ? 'numeric' : undefined }).format(new Date(month + '-15T12:00:00'))
}

export function timeLabel(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(locale(lang), { hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
}

export function weekdayLabel(date: string, lang: Lang): string {
  return new Intl.DateTimeFormat(locale(lang), { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(date + 'T12:00:00'))
}

/** Local YYYY-MM-DD of an event time ("2026-12-30" or an ISO date-time). */
export function localDateOf(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const d = new Date(value)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function shekelsToAgorot(input: string): number | null {
  const n = Number(input.replace(/[,\s₪]/g, ''))
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null
}

export function agorotToInput(a: number | null | undefined): string {
  return a === null || a === undefined ? '' : String(a / 100)
}
