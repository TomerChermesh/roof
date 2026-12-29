import { useEffect, useRef, useState, type ReactNode } from 'react'
import { TbRefresh } from 'react-icons/tb'
import { cn } from '../lib/cn'

const TRIGGER = 70

/** Pull down at the top of the page to sync, like a native app. */
export function PullToRefresh({ onRefresh, running, children }: { onRefresh: () => void; running: boolean; children: ReactNode }) {
  const [pull, setPull] = useState(0)
  const startY = useRef<number | null>(null)

  useEffect(() => {
    const onStart = (e: TouchEvent) => {
      startY.current = window.scrollY <= 0 && !document.body.style.overflow ? e.touches[0].clientY : null
    }
    const onMove = (e: TouchEvent) => {
      if (startY.current === null) return
      const d = e.touches[0].clientY - startY.current
      setPull(d > 0 ? Math.min(110, d * 0.5) : 0)
    }
    const onEnd = () => {
      setPull((p) => {
        if (p >= TRIGGER) {
          navigator.vibrate?.(10)
          onRefresh()
        }
        return 0
      })
      startY.current = null
    }
    window.addEventListener('touchstart', onStart, { passive: true })
    window.addEventListener('touchmove', onMove, { passive: true })
    window.addEventListener('touchend', onEnd)
    return () => {
      window.removeEventListener('touchstart', onStart)
      window.removeEventListener('touchmove', onMove)
      window.removeEventListener('touchend', onEnd)
    }
  }, [onRefresh])

  const show = pull > 8 || running
  return (
    <>
      <div className="pointer-events-none flex justify-center overflow-hidden transition-[height]" style={{ height: running ? 40 : pull * 0.6 }} aria-hidden="true">
        {show && (
          <span className={cn('mt-2 inline-flex size-8 items-center justify-center rounded-full bg-raised text-pine shadow-card', (running || pull >= TRIGGER) && 'text-apricot-ink')}>
            <TbRefresh size={18} className={cn(running && 'animate-spin-slow')} style={{ transform: running ? undefined : `rotate(${pull * 3}deg)` }} />
          </span>
        )}
      </div>
      {children}
    </>
  )
}
