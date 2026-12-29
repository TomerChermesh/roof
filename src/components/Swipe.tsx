import { useRef, useState, type ReactNode } from 'react'
import { TbCheck } from 'react-icons/tb'
import { cn } from '../lib/cn'

const THRESHOLD = 72

/**
 * A row you can swipe sideways (either direction) to run its main action,
 * like marking a bill paid or a task done. Tapping still works as usual.
 */
export function SwipeRow({ children, onSwipe, label, tone = 'success', className }: { children: ReactNode; onSwipe: () => void; label: string; tone?: 'success' | 'pine'; className?: string }) {
  const [dx, setDx] = useState(0)
  const [dragging, setDragging] = useState(false)
  const start = useRef<{ x: number; y: number; locked: 'x' | 'y' | null } | null>(null)
  const moved = useRef(false)

  const end = () => {
    if (Math.abs(dx) >= THRESHOLD) {
      navigator.vibrate?.(10)
      onSwipe()
    }
    setDx(0)
    setDragging(false)
    start.current = null
  }

  const armed = Math.abs(dx) >= THRESHOLD
  return (
    <div className={cn('relative overflow-hidden', className)}>
      <div
        className={cn('absolute inset-0 flex items-center px-5 text-sm font-medium transition-colors', dx > 0 ? 'justify-start' : 'justify-end', armed ? (tone === 'success' ? 'bg-success text-white' : 'bg-pine text-on-pine') : 'bg-sunken text-muted')}
        aria-hidden="true"
        style={{ direction: 'ltr' }}
      >
        <span className="inline-flex items-center gap-1.5">
          <TbCheck size={18} />
          {label}
        </span>
      </div>
      <div
        className="relative bg-raised"
        style={{ transform: `translateX(${dx}px)`, transition: dragging ? 'none' : 'transform .18s ease-out', touchAction: 'pan-y' }}
        onTouchStart={(e) => {
          start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, locked: null }
          moved.current = false
        }}
        onTouchMove={(e) => {
          const s = start.current
          if (!s) return
          const mx = e.touches[0].clientX - s.x
          const my = e.touches[0].clientY - s.y
          if (!s.locked && (Math.abs(mx) > 8 || Math.abs(my) > 8)) s.locked = Math.abs(mx) > Math.abs(my) ? 'x' : 'y'
          if (s.locked === 'x') {
            moved.current = true
            setDragging(true)
            setDx(Math.max(-140, Math.min(140, mx)))
          }
        }}
        onTouchEnd={end}
        onTouchCancel={() => {
          setDx(0)
          setDragging(false)
          start.current = null
        }}
        onClickCapture={(e) => {
          // A swipe shouldn't also count as a tap on the row
          if (moved.current) {
            e.stopPropagation()
            e.preventDefault()
            moved.current = false
          }
        }}
      >
        {children}
      </div>
    </div>
  )
}
