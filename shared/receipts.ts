// Turns an email (sender, subject, text) into a bill, or null when it isn't one.
// Pure functions, so they're easy to test without Gmail.

import { BILL_SUBJECT_WORDS, PROVIDERS, type Category, type Provider } from './categories'
import type { BillStatus } from './types'

export interface EmailInput {
  from: string
  subject: string
  text: string
  /** When the email arrived, YYYY-MM-DD */
  date: string
}

export interface SenderRuleInput {
  match: string
  category: Category
}

export interface ParsedBill {
  category: Category
  provider: string
  providerId: string | null
  title: string
  /** Agorot, or null when the amount is only in an attached PDF */
  amount: number | null
  currency: 'ILS' | 'USD' | 'EUR'
  issueDate: string
  dueDate: string | null
  periodStart: string | null
  periodEnd: string | null
  status: BillStatus
}

const NUM = String.raw`(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)`
const ILS = String.raw`(?:₪|ש["״'׳]?ח|שקל(?:ים)?|ILS|NIS)`
const QUOTE = `["״'׳]?`

const AMOUNT_LABELS = [
  `סה${QUOTE}כ\\s*לתשלום`,
  `סכום\\s*(?:ה)?לתשלום`,
  `סכום\\s*ששולם`,
  `הסכום\\s*לתשלום`,
  `סכום\\s*(?:ה)?חיוב`,
  `סה${QUOTE}כ\\s*(?:לחיוב|חיוב)`,
  `סה${QUOTE}כ\\s*כולל\\s*מע${QUOTE}מ`,
  `לתשלום`,
  `שולם`,
  `סה${QUOTE}כ`,
  `total\\s*(?:due|amount|charged)?`,
  `amount\\s*(?:due|charged|paid)?`,
]

const PAID_WORDS = /(קבלה|התשלום\s*(?:התקבל|בוצע|נקלט)|תודה\s*על\s*(?:ה)?תשלום|חויב(?:ה|ו)?\s*בהצלחה|אישור\s*תשלום|פרטי\s*התשלום\s*שבצעת|receipt|payment\s*(?:received|confirmation|successful)|you(?:'ve| have)\s*been\s*charged|thanks\s*for\s*your\s*(?:payment|purchase))/i
const AUTOPAY_WORDS = /(הוראת\s*קבע\s*(?:פעילה|בתוקף)|ייגבה\s*(?:ב)?הוראת\s*קבע|יחויב\s*(?:ב)?כרטיס|יבוצע\s*באמצעות\s*חיוב\s*כרטיס|חיוב\s*אוטומטי|will\s*be\s*charged\s*automatically|auto-?pay)/i
const DUE_LABEL = /(?:לתשלום\s*עד|יש\s*לשלם\s*עד|מועד\s*(?:ה)?תשלום(?:\s*(?:ה)?אחרון)?|תאריך\s*(?:ה)?תשלום|תאריך\s*(?:ה)?חיוב|יחויב\s*ב(?:תאריך)?|due\s*(?:date|by|on)?|pay\s*by)\s*[:\-–]?\s*/i
const DATE = String.raw`(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})`
const PERIOD = new RegExp(String.raw`(?:תקופת\s*(?:ה)?חשבון|לתקופה|תקופה|עבור\s*התקופה|for\s*the\s*period|billing\s*period)\s*[:\-–]?\s*(?:מ-?|from\s*)?` + DATE + String.raw`\s*(?:-|–|עד|to)\s*` + DATE, 'i')

export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|li|h\d|table)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#8362;|&#x20aa;/gi, '₪')
    .replace(/&amp;/gi, '&')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/[ \t\u200e\u200f\u202a-\u202e]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim()
}

function senderParts(from: string): { name: string; domain: string } {
  const email = from.match(/<([^>]+)>/)?.[1] ?? from
  const domain = (email.split('@')[1] ?? '').toLowerCase().trim()
  const name = from.replace(/<[^>]+>/, '').replace(/"/g, '').trim()
  return { name, domain }
}

export function findProvider(from: string, subject: string): Provider | null {
  const { name, domain } = senderParts(from)
  const byDomain = PROVIDERS.find((p) => p.domains.some((d) => domain === d || domain.endsWith('.' + d)))
  if (byDomain) return byDomain
  const hay = `${name} ${subject}`
  // Only Hebrew or multi-word names: a lone "Apple" or "HOT" in a newsletter isn't a bill
  const strong = (k: string) => /[\u0590-\u05FF]/.test(k) || k.includes(' ')
  return PROVIDERS.find((p) => p.keywords.some((k) => strong(k) && hay.includes(k))) ?? null
}

function looksLikeYear(raw: string): boolean {
  if (!/^\d{4}$/.test(raw)) return false
  const n = Number(raw)
  return n >= 1990 && n <= 2100
}

function toAgorot(raw: string): number {
  return Math.round(Number(raw.replace(/,/g, '')) * 100)
}

function toIso(d: string, m: string, y: string): string | null {
  const year = y.length === 2 ? 2000 + Number(y) : Number(y)
  const month = Number(m)
  const day = Number(d)
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 2000 || year > 2100) return null
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function extractAmount(text: string): { amount: number; currency: ParsedBill['currency'] } | null {
  const flat = text.replace(/\n/g, ' ')
  for (const label of AMOUNT_LABELS) {
    const re = new RegExp(`${label}\\s*[:\\-–]?\\s*(${ILS}|\\$|€|USD|EUR)?\\s*${NUM}\\s*(${ILS}|USD|EUR)?`, 'i')
    const m = flat.match(re)
    if (m) {
      const amount = toAgorot(m[2])
      if (amount <= 0 || amount > 100_000_00) continue
      const cur = (m[1] ?? m[3] ?? '').toUpperCase()
      const currency = cur === '$' || cur === 'USD' ? 'USD' : cur === '€' || cur === 'EUR' ? 'EUR' : 'ILS'
      return { amount, currency }
    }
  }
  // Right-to-left documents often put the number before its label: "431.99 סה"כ לתשלום"
  for (const label of AMOUNT_LABELS.slice(0, 6)) {
    const re = new RegExp(`${NUM}\\s*(?:${ILS})?\\s*[{}|)(]*\\s*${label}`, 'i')
    const m = flat.match(re)
    if (m) {
      const amount = toAgorot(m[1])
      if (amount > 0 && amount <= 100_000_00) return { amount, currency: 'ILS' }
    }
  }
  // Bare currency amounts, kept to one line. "₪11.90" comes first; "11.90 ₪" is common in
  // Hebrew mail but must not be a year ("14 January 2027\n₪11.90" is not ₪2,027).
  const symbolFirst = text.match(new RegExp(`${ILS}[ \\t]*${NUM}`, 'i'))
  if (symbolFirst) {
    const amount = toAgorot(symbolFirst[1])
    if (amount > 0 && amount <= 100_000_00) return { amount, currency: 'ILS' }
  }
  for (const m of text.matchAll(new RegExp(`${NUM}[ \\t]*${ILS}`, 'gi'))) {
    if (looksLikeYear(m[1])) continue
    const amount = toAgorot(m[1])
    if (amount > 0 && amount <= 100_000_00) return { amount, currency: 'ILS' }
  }
  const dollar = flat.match(new RegExp(`(?:\\$|USD)\\s*${NUM}`, 'i'))
  if (dollar) {
    const amount = toAgorot(dollar[1])
    if (amount > 0) return { amount, currency: 'USD' }
  }
  return null
}

export function extractDueDate(text: string): string | null {
  const m = text.replace(/\n/g, ' ').match(new RegExp(DUE_LABEL.source + DATE, 'i'))
  return m ? toIso(m[1], m[2], m[3]) : null
}

export function extractPeriod(text: string): { start: string; end: string } | null {
  const m = text.replace(/\n/g, ' ').match(PERIOD)
  if (!m) return null
  const start = toIso(m[1], m[2], m[3])
  const end = toIso(m[4], m[5], m[6])
  return start && end && start <= end ? { start, end } : null
}

function looksLikeBill(subject: string, text: string, provider: Provider | null): boolean {
  const hay = `${subject} ${text.slice(0, 3000)}`.toLowerCase()
  const billWord = BILL_SUBJECT_WORDS.some((w) => hay.includes(w.toLowerCase())) || PAID_WORDS.test(hay) || /חשבון|תשלום|לתשלום|payment|bill/.test(hay)
  // Cloud senders like google.com send plenty of mail that isn't a bill
  if (!provider || provider.category === 'cloud') return billWord
  return billWord || provider.keywords.some((k) => subject.includes(k))
}

function categoryForAmbiguous(provider: Provider, subject: string, text: string): Category {
  // Partner, Cellcom and HOT sell both mobile and home internet
  const hay = `${subject} ${text.slice(0, 2000)}`
  if (['partner', 'cellcom', 'hot'].includes(provider.id)) {
    if (/סיבים|אינטרנט|TV|טלוויזיה|נטפליקס|ראוטר|נתב|fiber/i.test(hay)) return 'internet'
    if (/סלולר|מובייל|נייד|קו\s|mobile/i.test(hay)) return 'phone'
  }
  return provider.category
}

/**
 * Household bills only: the sender must be a known provider (electricity, water, arnona, gas,
 * internet, phones, cloud) or match one of the household's sender rules. Food orders, parking
 * and online shopping are left out on purpose.
 * With hasPdf, a bill whose amount isn't in the email body is still returned, with amount null,
 * so the app can read the amount from the attached PDF.
 */
// Service mail from the same senders: sign-in codes, open requests, change-of-payer notices
const NOT_A_BILL = /קוד\s*(?:האימות|אימות|הכניסה)|הקוד\s*\d|ישמש\s*אותך\s*בכניסה|נפתחה\s*פני|עדכון\s*בקשה|המשך\s*פני|החלפת\s*(?:משלמים|מחזיקים)|verification\s*code|sign[- ]in\s*code|דו["״]?ח\s*(?:שנתי|רבעוני|תקופתי)|סוג\s*מסמך|receipt\s+from\s+Apple\s+(?!\.)[A-Z]/i

// Words that follow a city's name in subjects ("עיריית הרצליה קבלת תשלום", "עיריית רעננה מס' ...")
const AFTER_CITY = /^(?:קבל(?:ה|ת)|מס['׳]?|חשבון|תשלום|ארנונה|שובר|הודעה|אישור|דף|-|–)$/

/** "עיריית הוד השרון" out of a sender name or subject, without the words that follow it. */
export function cityName(s: string): string | null {
  const m = s.match(/(עיריית|מועצה\s*(?:מקומית|אזורית))\s+([^\s|,]+)(?:\s+([^\s|,]+))?/)
  if (!m) return null
  const words = [m[2], m[3]].filter((w): w is string => Boolean(w))
  const kept: string[] = []
  for (const w of words) {
    if (AFTER_CITY.test(w)) break
    kept.push(w.replace(/[:'׳"]+$/, ''))
  }
  return kept.length ? `${m[1].replace(/\s+/g, ' ')} ${kept.join(' ')}` : null
}

/** Hides ID numbers that some providers put in subjects ("ת.ז: 123456789"). */
export function redactIds(s: string): string {
  return s.replace(/(ת\.?\s*ז\.?|תעודת\s*זהות|ID)(\s*:?\s*)\d{5,9}/gi, '$1$2•••').replace(/\b\d{9}\b/g, '•••')
}

export function parseEmail(
  email: EmailInput,
  rules: SenderRuleInput[] = [],
  opts: { hasPdf?: boolean; labelCategory?: Category | null } = {},
): ParsedBill | null {
  const text = email.text
  if (NOT_A_BILL.test(`${email.subject} ${text.slice(0, 600)}`)) return null
  const provider = findProvider(email.from, email.subject)
  const labelled = opts.labelCategory ?? null
  const rule = rules.find((r) => {
    const m = r.match.toLowerCase().trim()
    return m.length > 1 && (email.from.toLowerCase().includes(m) || email.subject.toLowerCase().includes(m))
  })
  if (!provider && !rule && !labelled) return null
  if (!rule && !labelled && !looksLikeBill(email.subject, text, provider)) return null

  const money = extractAmount(`${email.subject}\n${text}`)
  if (!money && !opts.hasPdf) return null

  const dueDate = extractDueDate(text)
  const period = extractPeriod(text)
  const paidWords = PAID_WORDS.test(`${email.subject} ${text.slice(0, 1500)}`)
  const futureDue = dueDate !== null && dueDate > email.date
  let status: BillStatus = 'open'
  if (AUTOPAY_WORDS.test(text)) status = 'autopay'
  else if (paidWords && !futureDue) status = 'paid'
  // Subscriptions bill the card on file: a receipt with no due date is already paid
  else if (!dueDate && provider?.category === 'cloud') status = 'paid'

  // The user's own filing wins over a guess from the sender
  let category = rule?.category ?? labelled ?? (provider ? categoryForAmbiguous(provider, email.subject, text) : 'other')
  let providerName = provider?.he ?? (senderParts(email.from).name || senderParts(email.from).domain || 'לא ידוע')
  if (provider?.id === 'paybill') {
    // "שולם לרשות: עיריית הוד השרון · סוג תשלום: מים"
    const authority = text.match(/שולם\s*לרשות\s*:?\s*([^\n\t|]{3,40})/)?.[1]?.trim()
    const kind = text.match(/סוג\s*תשלום\s*:?\s*([^\n\t|]{2,30})/)?.[1] ?? ''
    if (authority) providerName = authority
    if (/מים|ביוב/.test(kind) && !rule) category = 'water'
  } else if (provider?.category === 'arnona') {
    const city = cityName(`${senderParts(email.from).name} ${email.subject}`)
    if (city) providerName = city
  }

  return {
    category,
    provider: providerName,
    providerId: provider?.id ?? null,
    title: redactIds(email.subject).slice(0, 140),
    amount: money?.amount ?? null,
    currency: money?.currency ?? 'ILS',
    issueDate: email.date,
    dueDate,
    periodStart: period?.start ?? null,
    periodEnd: period?.end ?? null,
    status,
  }
}

/** The Gmail search that finds likely bills and receipts. */
export function gmailQuery(sinceDays: number, rules: SenderRuleInput[] = [], labels: string[] = []): string {
  const domains = [...new Set(PROVIDERS.flatMap((p) => p.domains))]
  const fromPart = domains.map((d) => `from:${d}`).join(' OR ')
  const words = [...new Set(PROVIDERS.flatMap((p) => p.keywords).filter((k) => k.length > 2 && (/[\u0590-\u05FF]/.test(k) || k.includes(' '))))].map((w) => (w.includes(' ') ? `"${w}"` : w)).join(' OR ')
  const ruleParts = rules
    .map((r) => r.match.trim())
    .filter((m) => m.length > 1)
    .map((m) => (m.includes('@') || m.includes('.') ? `from:${m}` : `"${m.replace(/"/g, '')}"`))
  const any = [fromPart, `subject:(${words})`, ...ruleParts, ...labels].join(' OR ')
  return `newer_than:${sinceDays}d -category:promotions -in:chats (${any})`
}
