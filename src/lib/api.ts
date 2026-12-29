import { useCallback, useEffect, useSyncExternalStore } from 'react'

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code)
  }
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: init.method ?? 'GET',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json', 'x-roof': '1' },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? 'server')
  return data as T
}

// A tiny query cache: components read by key, mutations invalidate by prefix.
type Entry = { data?: unknown; error?: unknown; promise?: Promise<unknown>; at: number }
const cache = new Map<string, Entry>()
const listeners = new Set<() => void>()
let version = 0
const emit = () => {
  version++
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

function load(key: string): Promise<unknown> {
  const existing = cache.get(key)
  if (existing?.promise) return existing.promise
  const promise = api<unknown>(key)
    .then((data) => cache.set(key, { data, at: Date.now() }))
    .catch((error) => cache.set(key, { ...cache.get(key), error, promise: undefined, at: Date.now() }))
    .finally(emit)
  cache.set(key, { ...existing, promise, at: existing?.at ?? 0 })
  return promise
}

export function invalidate(...prefixes: string[]): void {
  for (const key of [...cache.keys()]) {
    if (prefixes.some((p) => key.startsWith(p))) {
      const e = cache.get(key)!
      cache.set(key, { ...e, at: 0 })
      void load(key)
    }
  }
}

export function setQueryData<T>(key: string, fn: (old: T | undefined) => T): void {
  const e = cache.get(key)
  cache.set(key, { ...e, data: fn(e?.data as T | undefined), at: Date.now() })
  emit()
}

export function useQuery<T>(key: string | null, staleMs = 30_000): { data: T | undefined; error: unknown; loading: boolean; refresh: () => void } {
  useSyncExternalStore(subscribe, () => version)
  const entry = key ? cache.get(key) : undefined
  useEffect(() => {
    if (!key) return
    const e = cache.get(key)
    if (!e || (Date.now() - e.at > staleMs && !e.promise)) void load(key)
  }, [key, staleMs])
  const refresh = useCallback(() => key && invalidate(key), [key])
  return { data: entry?.data as T | undefined, error: entry?.data ? undefined : entry?.error, loading: Boolean(key && !entry?.data && !entry?.error), refresh }
}

export function clearCache(): void {
  cache.clear()
  emit()
}

// Refresh on focus, like a native app coming back to the foreground
if (typeof window !== 'undefined') {
  window.addEventListener('focus', () => {
    for (const [key, e] of cache) if (Date.now() - e.at > 60_000) void load(key)
  })
}
