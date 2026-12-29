import { useCallback, useEffect, useState } from 'react'
import type { SyncResult } from '../../shared/types'
import { api, invalidate } from './api'

let runningPromise: Promise<SyncResult> | null = null
let openedSync = false
const subs = new Set<(r: SyncResult | null, running: boolean) => void>()

async function run(force: boolean): Promise<SyncResult> {
  if (runningPromise) return runningPromise
  subs.forEach((s) => s(null, true))
  runningPromise = api<SyncResult>('/sync', { method: 'POST', body: { force } })
    .then((r) => {
      if (!r.skipped) invalidate('/dashboard', '/bills', '/fixed', '/events', '/stats', '/me')
      return r
    })
    .finally(() => {
      runningPromise = null
    })
  const r = await runningPromise.catch(() => ({ ok: false, billsAdded: 0, eventsSynced: 0, errors: ['sync_failed'], lastSyncAt: null }) as SyncResult)
  subs.forEach((s) => s(r, false))
  return r
}

/** Syncs once when the app opens, and exposes the sync button's state. */
export function useSync(enabled: boolean) {
  const [running, setRunning] = useState(false)
  const [last, setLast] = useState<SyncResult | null>(null)

  useEffect(() => {
    const s = (r: SyncResult | null, isRunning: boolean) => {
      setRunning(isRunning)
      if (r) setLast(r)
    }
    subs.add(s)
    return () => {
      subs.delete(s)
    }
  }, [])

  useEffect(() => {
    if (enabled && !openedSync) {
      openedSync = true
      void run(false)
    }
  }, [enabled])

  const syncNow = useCallback(() => run(true), [])
  return { running, last, syncNow }
}
