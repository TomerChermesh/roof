// Bottom-bar icons drawn from the same rounded shapes as the Roof mark.
// Inactive: outlined in the muted ink. Active: filled, with the apricot accent.

interface P {
  active: boolean
}

const S = { width: 26, height: 26, viewBox: '0 0 24 24', 'aria-hidden': true } as const

export function HomeIcon({ active }: P) {
  const bar = (x: number, h: number, accent = false) => <rect x={x} y={21 - h} width="2.8" height={h} rx="1.4" fill={active ? (accent ? 'var(--apricot)' : 'var(--pine)') : 'currentColor'} />
  return (
    <svg {...S}>
      {bar(2.4, 6)}
      {bar(6.6, 10.5)}
      {bar(10.6, 16, true)}
      {bar(14.6, 10.5)}
      {bar(18.8, 6)}
    </svg>
  )
}

export function MoneyIcon({ active }: P) {
  return (
    <svg {...S} fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="6" width="18" height="13.5" rx="4" stroke={active ? 'var(--pine)' : 'currentColor'} fill={active ? 'var(--pine)' : 'none'} />
      <path d="M7 6V5a2 2 0 0 1 2-2h8" stroke={active ? 'var(--pine)' : 'currentColor'} />
      <rect x="14" y="10.5" width="7" height="4.5" rx="2.25" fill={active ? 'var(--apricot)' : 'none'} stroke={active ? 'var(--apricot)' : 'currentColor'} />
    </svg>
  )
}

export function TasksIcon({ active }: P) {
  return (
    <svg {...S} fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="6" stroke={active ? 'var(--pine)' : 'currentColor'} fill={active ? 'var(--pine)' : 'none'} />
      <path d="m8 12.3 2.8 2.8L16.3 9.4" stroke={active ? 'var(--on-pine)' : 'currentColor'} strokeWidth="2.2" />
    </svg>
  )
}

export function CalendarIcon({ active }: P) {
  return (
    <svg {...S} fill="none" strokeWidth="2" strokeLinecap="round">
      <rect x="3" y="5" width="18" height="16" rx="5" stroke={active ? 'var(--pine)' : 'currentColor'} fill={active ? 'var(--pine)' : 'none'} />
      <path d="M8 3v4M16 3v4" stroke={active ? 'var(--pine)' : 'currentColor'} />
      <circle cx="15.5" cy="15" r="2.2" fill={active ? 'var(--apricot)' : 'currentColor'} stroke="none" />
    </svg>
  )
}

export function MoreIcon({ active }: P) {
  const sq = (x: number, y: number, accent = false) => (
    <rect x={x} y={y} width="7.5" height="7.5" rx="2.6" strokeWidth="2" stroke={active ? (accent ? 'var(--apricot)' : 'var(--pine)') : 'currentColor'} fill={active ? (accent ? 'var(--apricot)' : 'var(--pine)') : 'none'} />
  )
  return (
    <svg {...S}>
      {sq(3, 3)}
      {sq(13.5, 3)}
      {sq(3, 13.5)}
      {sq(13.5, 13.5, true)}
    </svg>
  )
}
