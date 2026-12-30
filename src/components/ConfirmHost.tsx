import { useEffect, useRef, useSyncExternalStore } from 'react'
import { TbAlertTriangle, TbTrash } from 'react-icons/tb'
import { answer, confirmStore } from '../lib/confirm'
import { cn } from '../lib/cn'
import { useI18n } from '../lib/i18n'
import { Button } from './ui'

/** The confirmation sheet: drawn once in App, opened with ask(). */
export function ConfirmHost() {
  const { t } = useI18n()
  const req = useSyncExternalStore(confirmStore.subscribe, confirmStore.get)
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!req) return
    const prev = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && answer(false)
    document.addEventListener('keydown', onKey)
    cancelRef.current?.focus({ preventScroll: true })
    return () => {
      document.removeEventListener('keydown', onKey)
      prev?.focus?.()
    }
  }, [req])

  if (!req) return null
  const danger = req.tone !== 'neutral'
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center" role="presentation">
      <div className="animate-fade absolute inset-0 bg-black/40" onClick={() => answer(false)} aria-hidden="true" />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby={req.body ? 'confirm-body' : undefined}
        className="animate-sheet pb-safe relative w-full max-w-md rounded-t-[26px] bg-raised px-5 pt-3 shadow-sheet sm:rounded-[26px]"
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line sm:hidden" aria-hidden="true" />
        <div className="flex flex-col items-center text-center">
          <span className={cn('flex size-14 items-center justify-center rounded-full', danger ? 'bg-danger-tint text-danger' : 'bg-butter text-warning')} aria-hidden="true">
            {danger ? <TbTrash size={26} strokeWidth={1.75} /> : <TbAlertTriangle size={26} strokeWidth={1.75} />}
          </span>
          <h2 id="confirm-title" className="font-display mt-3 text-[20px] font-semibold">
            {req.title}
          </h2>
          {req.body && (
            <p id="confirm-body" className="mt-1.5 text-[15px] leading-relaxed text-muted">
              {req.body}
            </p>
          )}
        </div>
        <div className="mt-5 mb-4 flex flex-col gap-2">
          <Button variant={danger ? 'danger-solid' : 'primary'} onClick={() => answer(true)}>
            {req.confirmLabel}
          </Button>
          <Button ref={cancelRef} variant="secondary" onClick={() => answer(false)}>
            {t('common.cancel')}
          </Button>
        </div>
      </div>
    </div>
  )
}
