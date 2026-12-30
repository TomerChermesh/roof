import { useEffect } from 'react'
import type { Bill } from '../../shared/types'
import { api, invalidate } from './api'

const tried = new Set<string>()
let running = false

/** Fills in amounts that live only in a bill's PDF, a few at a time, while the app is open. */
async function resolvePending(): Promise<void> {
  if (running) return
  running = true
  try {
    const bills = await api<Bill[]>('/bills')
    const pending = bills.filter((b) => b.amountStatus === 'pending' && b.hasPdf && !tried.has(b.id)).slice(0, 12)
    if (!pending.length) return
    const { readBillPdf } = await import('./pdfRead')
    for (const b of pending) {
      tried.add(b.id)
      try {
        const res = await fetch(`/api/bills/${b.id}/pdf`, { credentials: 'same-origin' })
        if (!res.ok) continue
        const read = await readBillPdf(await res.arrayBuffer())
        await api(`/bills/${b.id}/resolve`, { method: 'POST', body: read })
      } catch {
        await api(`/bills/${b.id}/resolve`, { method: 'POST', body: { amount: null } }).catch(() => undefined)
      }
    }
    invalidate('/bills', '/dashboard', '/fixed', '/stats')
  } finally {
    running = false
  }
}

export function usePendingAmounts(trigger: unknown): void {
  useEffect(() => {
    const id = setTimeout(() => void resolvePending(), 1500)
    return () => clearTimeout(id)
  }, [trigger])
}
