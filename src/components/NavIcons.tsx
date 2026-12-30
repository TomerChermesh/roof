// Bottom-bar icons: small duotone drawings in the app's pastels, outlined in ink.
// Each tab has its own pastel; the active tab sits on a blob of it (see Layout).

interface P {
  active: boolean
}

const S = { width: 28, height: 28, viewBox: '0 0 28 28', 'aria-hidden': true, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const ink = (active: boolean) => (active ? 'var(--ink)' : 'var(--ink-muted)')
// On the active tab the pastel moves to the blob behind, and the drawing turns white on it
const fill = (active: boolean, pastel: string) => (active ? 'var(--surface-raised)' : pastel)
const inner = (active: boolean, pastel: string) => (active ? pastel : 'var(--surface-raised)')

export function HomeIcon({ active }: P) {
  return (
    <svg {...S} strokeWidth="1.8">
      <path d="M6.5 12.5V21a2.5 2.5 0 0 0 2.5 2.5h10a2.5 2.5 0 0 0 2.5-2.5v-8.5" fill={fill(active, 'var(--apricot-tint)')} stroke={ink(active)} />
      <path d="M3.5 13.5 14 5l10.5 8.5" stroke="var(--apricot)" strokeWidth="2.4" />
      <rect x="11.5" y="16" width="5" height="7.5" rx="2" fill={inner(active, 'var(--apricot-tint)')} stroke={ink(active)} />
    </svg>
  )
}

export function MoneyIcon({ active }: P) {
  return (
    <svg {...S} strokeWidth="1.8">
      <circle cx="19" cy="7.5" r="3.8" fill="var(--apricot)" stroke={ink(active)} />
      <rect x="3.5" y="9" width="21" height="14.5" rx="4.5" fill={fill(active, 'var(--butter)')} stroke={ink(active)} />
      <rect x="16" y="13.5" width="8.5" height="5.5" rx="2.75" fill={inner(active, 'var(--butter)')} stroke={ink(active)} />
      <circle cx="19" cy="16.25" r="1.1" fill={ink(active)} stroke="none" />
    </svg>
  )
}

export function TasksIcon({ active }: P) {
  return (
    <svg {...S} strokeWidth="1.8">
      <rect x="5" y="5" width="18" height="19" rx="5" fill={fill(active, 'var(--pine-tint)')} stroke={ink(active)} />
      <rect x="10" y="3" width="8" height="4" rx="2" fill={inner(active, 'var(--pine-tint)')} stroke={ink(active)} />
      <path d="m9.5 15 3 3 6-6.5" stroke="var(--pine)" strokeWidth="2.4" />
    </svg>
  )
}

export function CalendarIcon({ active }: P) {
  return (
    <svg {...S} strokeWidth="1.8">
      <rect x="4" y="6" width="20" height="18" rx="5" fill={fill(active, 'var(--lavender)')} stroke={ink(active)} />
      <path d="M4.5 11.5h19" stroke={ink(active)} />
      <path d="M9.5 3.5v4M18.5 3.5v4" stroke={ink(active)} />
      <circle cx="18" cy="17.5" r="2.6" fill="var(--apricot)" stroke="none" />
    </svg>
  )
}

export function MoreIcon({ active }: P) {
  const sq = (x: number, y: number, pastel: string) => <rect x={x} y={y} width="9" height="9" rx="3.2" fill={active ? 'var(--surface-raised)' : pastel} stroke={ink(active)} strokeWidth="1.8" />
  return (
    <svg {...S}>
      {sq(4, 4, 'var(--apricot-tint)')}
      {sq(15, 4, 'var(--butter)')}
      {sq(4, 15, 'var(--pine-tint)')}
      {sq(15, 15, 'var(--lavender)')}
    </svg>
  )
}
