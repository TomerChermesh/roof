// A utility bill and its receipt arrive as two mails, often both as PDFs read later, so the
// pair can't always be matched when the mail comes in. This pairs them afterwards.

import { daysBetween } from './dates'

export interface ReconcileBill {
  id: string
  category: string
  amount: number
  status: string
  issue_date: string
  period_start: string | null
}

/** Categories billed by one mail and confirmed by another. Monthly charges repeat the same amount, so they stay out. */
export const PAIRED_CATEGORIES = ['electricity', 'water', 'gas', 'arnona']
const WINDOW_DAYS = 120

/**
 * Each paid mail without a billing period (a receipt) that matches an earlier bill of the same
 * category and amount within 120 days settles that bill. One receipt settles one bill.
 */
export function pairReceipts(bills: ReconcileBill[]): { keep: string; drop: string; paidAt: string }[] {
  const sorted = [...bills].filter((b) => PAIRED_CATEGORIES.includes(b.category) && b.amount > 0).sort((a, b) => a.issue_date.localeCompare(b.issue_date))
  const used = new Set<string>()
  const pairs: { keep: string; drop: string; paidAt: string }[] = []
  for (const receipt of sorted) {
    if (receipt.status !== 'paid' || receipt.period_start || used.has(receipt.id)) continue
    // The nearest earlier bill wins
    const bill = sorted
      .filter((b) => b.id !== receipt.id && !used.has(b.id) && b.category === receipt.category && b.amount === receipt.amount)
      .filter((b) => b.issue_date <= receipt.issue_date && daysBetween(b.issue_date, receipt.issue_date) <= WINDOW_DAYS)
      .pop()
    if (!bill) continue
    used.add(bill.id)
    used.add(receipt.id)
    pairs.push({ keep: bill.id, drop: receipt.id, paidAt: receipt.issue_date })
  }
  return pairs
}
