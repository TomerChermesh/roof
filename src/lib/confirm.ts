// In-app confirmation instead of the browser's confirm(): ask() opens the sheet that
// ConfirmHost draws and resolves true or false when the person answers.

export interface ConfirmRequest {
  title: string
  body?: string
  confirmLabel: string
  tone?: 'danger' | 'neutral'
}

type State = (ConfirmRequest & { resolve: (ok: boolean) => void }) | null

let state: State = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function ask(req: ConfirmRequest): Promise<boolean> {
  state?.resolve(false)
  return new Promise((resolve) => {
    state = { ...req, resolve }
    emit()
  })
}

export function answer(ok: boolean) {
  const s = state
  state = null
  emit()
  s?.resolve(ok)
}

export const confirmStore = {
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  get: () => state,
}
