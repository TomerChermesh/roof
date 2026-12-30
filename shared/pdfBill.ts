// Reads a bill's amount, dates and kind from the text of its PDF.
// PDF text from right-to-left documents is messy: words run together, labels come after their
// numbers, and some generators store numbers back to front ("38.248" for 248.38).

import type { Category } from './categories'
import { extractDueDate, extractPeriod } from './receipts'

export interface PdfBill {
  amount: number | null
  confidence: 'label' | 'guess' | 'none'
  dueDate: string | null
  periodStart: string | null
  periodEnd: string | null
  category: Category | null
  autopay: boolean
  paid: boolean
  /** A credit note: the amount comes back to you instead of being paid. */
  credit: boolean
}

const MONEY = /(?<![\d.,/])(\d{1,3}(?:,\d{3})+(?:\.\d{2})?|\d+\.\d{2})(?![\d/]|\.\d)/g

/** Undo numbers stored back to front: "38.248" → "248.38", but leave dates like 17.12.2026 alone. */
export function fixReversedNumbers(text: string): string {
  return text.replace(/(?<![\d.,/])(\d{1,2})\.(\d{3,6})(?![\d.,/])/g, (_, a: string, b: string) => `${b}.${a}`)
}

const LABELS = [
  /סה["״'׳]?\s*כ\s*לתשלום/g,
  /סכום\s*(?:ה)?לתשלום/g,
  /סה["״'׳]?\s*כ\s*(?:חיובים\s*(?:ו\s*זיכויים)?\s*)?(?:לתקופת\s*החשבון\s*)?כולל\s*מע["״'׳]?\s*מ/g,
  /סה["״'׳]?\s*כ\s*(?:לחיוב|חיוב)/g,
  // "לתשלום בש״ח: 1,301.10 סה״כ" (the words come out of the PDF in reverse order)
  /לתשלום\s*(?:ב\s*ש["״'׳]?\s*ח)?\s*:/g,
  /total\s*(?:due|amount)?/gi,
]

function toAgorot(raw: string): number {
  return Math.round(Number(raw.replace(/,/g, '')) * 100)
}

const CREDIT = /הודעת\s*זיכוי|חשבונית\s*זיכוי|credit\s*note/i

/** A bill total: at least ₪5 (any size for a credit), and not a date written as year.month ("2024.06"). */
function plausible(raw: string, credit = false): boolean {
  if (/^(19|20)\d{2}\.(0[1-9]|1[0-2])$/.test(raw.replace(/,/g, ''))) return false
  return toAgorot(raw) >= (credit ? 1 : 500)
}

/** A rate, not money: "18.00 %" or "%18.00". */
function isPercent(text: string, pos: number, len: number): boolean {
  return /^\s*%/.test(text.slice(pos + len, pos + len + 3)) || /%\s*-?$/.test(text.slice(Math.max(0, pos - 3), pos))
}

function nearestMoney(text: string, from: number, to: number, credit = false): string | null {
  let best: { v: string; d: number } | null = null
  const win = text.slice(Math.max(0, from - 80), to + 80)
  const offset = Math.max(0, from - 80)
  for (const m of win.matchAll(MONEY)) {
    const pos = offset + (m.index ?? 0)
    const d = pos < from ? from - (pos + m[0].length) : pos - to
    if (!plausible(m[1], credit) || isPercent(win, m.index ?? 0, m[0].length)) continue
    if (!best || d < best.d) best = { v: m[1], d }
  }
  return best?.v ?? null
}

export function readPdfBill(raw: string): PdfBill {
  const text = fixReversedNumbers(raw.replace(/\u200e|\u200f/g, ''))
  let amount: number | null = null
  let confidence: PdfBill['confidence'] = 'none'
  const credit = CREDIT.test(text)

  for (const label of LABELS) {
    for (const m of text.matchAll(label)) {
      const v = nearestMoney(text, m.index ?? 0, (m.index ?? 0) + m[0].length, credit)
      if (v) {
        amount = toAgorot(v)
        confidence = 'label'
        break
      }
    }
    if (amount !== null) break
  }

  if (amount === null) {
    // No readable labels (some PDFs encode Hebrew glyphs): the amount that repeats most is the
    // total, and between equally common ones the smaller is the period's, not the year's.
    const counts = new Map<string, number>()
    for (const m of text.matchAll(MONEY)) if (m[1].includes('.') && toAgorot(m[1]) >= 1000 && plausible(m[1])) counts.set(m[1], (counts.get(m[1]) ?? 0) + 1)
    const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1] || toAgorot(a[0]) - toAgorot(b[0]))
    if (ranked.length && ranked[0][1] >= 2) {
      amount = toAgorot(ranked[0][0])
      confidence = 'guess'
    }
  }

  const spaced = text.replace(/\s+/g, ' ')
  const period = extractPeriod(spaced)
  let category: Category | null = null
  if (/קוט["״'׳]?\s*ש|צריכת\s*חשמל|kwh/i.test(text)) category = 'electricity'
  else if (/מ["״'׳]?\s*ק\b|צריכת\s*מים/.test(text)) category = 'water'
  // Home internet: the router or fiber line on the bill (Partner, Bezeq, HOT send phone and internet alike)
  else if (/נתב|ראוטר|סיבים|סיב\s*אופטי|fiber/i.test(text)) category = 'internet'
  else if (/ארנונה/.test(text)) category = 'arnona'

  return {
    amount,
    confidence,
    dueDate: extractDueDate(spaced),
    periodStart: period?.start ?? null,
    periodEnd: period?.end ?? null,
    category,
    autopay: /הוראת\s*קבע\s*(?:פעילה|בתוקף)|יבוצע\s*באמצעות\s*חיוב\s*כרטיס|יחויב\s*(?:ב)?כרטיס/.test(text),
    paid: /העתק\s*קבלה|מספר\s*קבלה|שולם\s*על\s*ידי/.test(text),
    credit,
  }
}
