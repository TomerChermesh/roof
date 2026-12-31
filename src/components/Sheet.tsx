import { useEffect, useRef, type ReactNode } from 'react'
import { TbX } from 'react-icons/tb'
import { useI18n } from '../lib/i18n'
import { IconButton } from './ui'

/** A bottom sheet on phones, a centered dialog on wider screens. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const { t } = useI18n()
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    ref.current?.querySelector<HTMLElement>('input, select, textarea, button:not([data-close])')?.focus({ preventScroll: true })
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      prev?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-x-0 top-0 bottom-[var(--kb,0px)] z-50 flex items-end justify-center transition-[bottom] duration-200 sm:items-center" role="presentation">
      <div className="animate-fade absolute inset-0 bg-black/40" onClick={onClose} aria-hidden="true" />
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className="animate-sheet relative flex max-h-[calc(var(--vvh,100dvh)-16px)] w-full max-w-lg flex-col rounded-t-[26px] bg-raised shadow-sheet sm:rounded-[26px]">
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line sm:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between px-4 pt-2">
          <h2 className="text-[17px] font-semibold">{title}</h2>
          <IconButton label={t('common.close')} onClick={onClose} data-close>
            <TbX size={22} />
          </IconButton>
        </div>
        <div className="sheet-body pb-safe overscroll-contain overflow-y-auto px-4 pt-2">{children}</div>
      </div>
    </div>
  )
}
