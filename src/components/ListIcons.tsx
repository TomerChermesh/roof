// Icons for lists and the add sheet, drawn like the bottom-bar icons: small duotone
// drawings in the app's pastels, outlined in ink. Decorative: always aria-hidden.

const ink = 'var(--ink)'
const base = (size: number) => ({ width: size, height: size, viewBox: '0 0 28 28', fill: 'none', 'aria-hidden': true, strokeLinecap: 'round', strokeLinejoin: 'round', strokeWidth: 1.8 }) as const
type P = { size?: number }

export function BellArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <path d="M7 19.5V13a7 7 0 0 1 14 0v6.5l1.5 2h-17z" fill="var(--butter)" stroke={ink} />
      <path d="M11.5 24a2.6 2.6 0 0 0 5 0" stroke={ink} />
      <circle cx="20.5" cy="7.5" r="3" fill="var(--apricot)" stroke="none" />
    </svg>
  )
}

export function HouseArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <path d="M6.5 12.5V21a2.5 2.5 0 0 0 2.5 2.5h10a2.5 2.5 0 0 0 2.5-2.5v-8.5" fill="var(--apricot-tint)" stroke={ink} />
      <path d="M3.5 13.5 14 5l10.5 8.5" stroke="var(--apricot)" strokeWidth="2.4" />
      <circle cx="11" cy="17" r="1.8" fill={ink} stroke="none" />
      <circle cx="17" cy="17" r="1.8" fill="var(--pine)" stroke="none" />
    </svg>
  )
}

export function GearArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <path
        d="M12 3.5h4l.6 3 2.4 1.4 2.9-1 2 3.4-2.3 2 .1 2.7 2.2 2-2 3.4-2.9-1-2.4 1.4-.6 3h-4l-.6-3-2.4-1.4-2.9 1-2-3.4 2.3-2-.1-2.7-2.2-2 2-3.4 2.9 1L11.4 6.5z"
        fill="var(--sky)"
        stroke={ink}
      />
      <circle cx="14" cy="14" r="3.6" fill="var(--surface-raised)" stroke={ink} />
    </svg>
  )
}

export function ChatArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <path d="M5 6.5h18a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-9l-5 4v-4H5a2 2 0 0 1-2-2V8.5a2 2 0 0 1 2-2z" fill="var(--lavender)" stroke={ink} />
      <circle cx="9.5" cy="13.3" r="1.4" fill={ink} stroke="none" />
      <circle cx="14" cy="13.3" r="1.4" fill={ink} stroke="none" />
      <circle cx="18.5" cy="13.3" r="1.4" fill="var(--apricot)" stroke="none" />
    </svg>
  )
}

export function ShieldArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <path d="M14 3.5 23 7v6.5c0 5.5-3.8 9.2-9 11-5.2-1.8-9-5.5-9-11V7z" fill="var(--pine-tint)" stroke={ink} />
      <path d="m10 14 3 3 5-5.5" stroke="var(--pine)" strokeWidth="2.4" />
    </svg>
  )
}

export function DocArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <path d="M7 3.5h9.5L22 9v13.5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-17a2 2 0 0 1 2-2z" fill="var(--butter)" stroke={ink} />
      <path d="M16.5 3.5V9H22" fill="var(--surface-raised)" stroke={ink} />
      <path d="M9 14h9M9 18h6" stroke={ink} />
    </svg>
  )
}

export function DoorArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <path d="M5 4.5h10v19H5z" fill="var(--danger-tint)" stroke={ink} />
      <circle cx="12" cy="14" r="1.2" fill={ink} stroke="none" />
      <path d="M18 14h7.5M22.5 10.5 26 14l-3.5 3.5" stroke="var(--danger)" strokeWidth="2.2" />
    </svg>
  )
}

export function PhoneArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <rect x="7.5" y="3" width="13" height="22" rx="3.5" fill="var(--apricot-tint)" stroke={ink} />
      <path d="M14 9v7.5M11 13.5l3 3 3-3" stroke="var(--apricot-ink)" strokeWidth="2.2" />
      <path d="M12 21.5h4" stroke={ink} />
    </svg>
  )
}

export function MailArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <rect x="3.5" y="6.5" width="21" height="15" rx="3.5" fill="var(--apricot-tint)" stroke={ink} />
      <path d="m4.5 8 9.5 7.5L23.5 8" stroke={ink} />
      <circle cx="22" cy="6.5" r="3" fill="var(--apricot)" stroke="none" />
    </svg>
  )
}

export function CalendarArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <rect x="4" y="6" width="20" height="18" rx="5" fill="var(--lavender)" stroke={ink} />
      <path d="M4.5 11.5h19M9.5 3.5v4M18.5 3.5v4" stroke={ink} />
      <circle cx="18" cy="17.5" r="2.6" fill="var(--apricot)" stroke="none" />
    </svg>
  )
}

export function CalendarPlusArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <rect x="4" y="6" width="20" height="18" rx="5" fill="var(--lavender)" stroke={ink} />
      <path d="M4.5 11.5h19M9.5 3.5v4M18.5 3.5v4" stroke={ink} />
      <path d="M14 14.5v6M11 17.5h6" stroke="var(--apricot-ink)" strokeWidth="2.2" />
    </svg>
  )
}

export function ChecklistArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <rect x="5" y="5" width="18" height="19" rx="5" fill="var(--pine-tint)" stroke={ink} />
      <rect x="10" y="3" width="8" height="4" rx="2" fill="var(--surface-raised)" stroke={ink} />
      <path d="m9.5 15 3 3 6-6.5" stroke="var(--pine)" strokeWidth="2.4" />
    </svg>
  )
}

export function ReceiptArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <path d="M6.5 3.5h15v21l-2.5-1.8-2.5 1.8-2.5-1.8-2.5 1.8-2.5-1.8-2.5 1.8z" fill="var(--butter)" stroke={ink} />
      <path d="M10 9.5h8M10 13.5h8" stroke={ink} />
      <circle cx="17" cy="18" r="1.8" fill="var(--apricot)" stroke="none" />
    </svg>
  )
}

export function RepeatArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <circle cx="14" cy="14" r="10.5" fill="var(--sky)" stroke={ink} />
      <path d="M9 12.5a5.5 5.5 0 0 1 9.5-2.5M19 15.5a5.5 5.5 0 0 1-9.5 2.5" stroke={ink} />
      <path d="M18.8 6.8v3.4h-3.4M9.2 21.2v-3.4h3.4" stroke="var(--apricot-ink)" strokeWidth="2" />
    </svg>
  )
}

export function CoinsArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <ellipse cx="11" cy="18.5" rx="7" ry="4" fill="var(--pine-tint)" stroke={ink} />
      <ellipse cx="11" cy="15" rx="7" ry="4" fill="var(--pine-tint)" stroke={ink} />
      <circle cx="19" cy="10" r="6" fill="var(--apricot)" stroke={ink} />
      <path d="M19 7.5v5" stroke="var(--surface-raised)" strokeWidth="2" />
    </svg>
  )
}

export function TrashArt({ size = 22 }: P) {
  return (
    <svg {...base(size)}>
      <path d="M7 9h14l-1.2 14a2 2 0 0 1-2 1.8h-7.6a2 2 0 0 1-2-1.8z" fill="var(--danger-tint)" stroke={ink} />
      <path d="M4.5 9h19M11 5h6M12 13v7M16 13v7" stroke={ink} />
    </svg>
  )
}

export function BagArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <path d="M5.5 9.5h17l-1.3 13a2 2 0 0 1-2 1.8H8.8a2 2 0 0 1-2-1.8z" fill="var(--pine-tint)" stroke={ink} />
      <path d="M10 12V8a4 4 0 0 1 8 0v4" stroke={ink} />
      <circle cx="18.5" cy="17.5" r="2.6" fill="var(--apricot)" stroke="none" />
    </svg>
  )
}

export function PillArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <rect x="3" y="10" width="22" height="9" rx="4.5" transform="rotate(-35 14 14.5)" fill="var(--lavender)" stroke={ink} />
      <path d="m11 10.5 6 7.5" stroke={ink} />
      <circle cx="20" cy="21" r="2.4" fill="var(--apricot)" stroke="none" />
    </svg>
  )
}

export function SofaArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <path d="M6 13V10a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3" fill="var(--butter)" stroke={ink} />
      <path d="M4 14.5a2 2 0 0 1 4 0V17h12v-2.5a2 2 0 0 1 4 0V21H4z" fill="var(--apricot-tint)" stroke={ink} />
      <path d="M6.5 21v2.5M21.5 21v2.5" stroke={ink} />
    </svg>
  )
}

export function BasketArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <path d="M3.5 11h21l-2.2 11a2 2 0 0 1-2 1.5H7.7a2 2 0 0 1-2-1.5z" fill="var(--sky)" stroke={ink} />
      <path d="M9 11 13 4.5M19 11l-4-6.5M10.5 15v4.5M14 15v4.5M17.5 15v4.5" stroke={ink} />
    </svg>
  )
}

export function WrenchArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <path d="M18.5 4a5.5 5.5 0 0 0-5.2 7.3L4.8 19.8a2.5 2.5 0 0 0 3.5 3.5l8.5-8.5A5.5 5.5 0 0 0 24 9.5l-3.3 3.3-3.6-.9-.9-3.6L19.5 5z" fill="var(--sky)" stroke={ink} />
      <circle cx="6.6" cy="21.5" r="1.1" fill="var(--apricot)" stroke="none" />
    </svg>
  )
}

export function RenewArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <path d="M7 3.5h9.5L22 9v13.5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-17a2 2 0 0 1 2-2z" fill="var(--butter)" stroke={ink} />
      <path d="M16.5 3.5V9H22" fill="var(--surface-raised)" stroke={ink} />
      <circle cx="13.5" cy="16.5" r="4.5" fill="var(--surface-raised)" stroke={ink} />
      <path d="M13.5 14.2v2.5l1.6 1" stroke="var(--apricot-ink)" strokeWidth="1.8" />
    </svg>
  )
}

export function KeyArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <circle cx="9.5" cy="14" r="5.5" fill="var(--butter)" stroke={ink} />
      <circle cx="9.5" cy="14" r="1.8" fill="var(--surface-raised)" stroke={ink} />
      <path d="M15 14h9.5M21 14v3.5M24 14v2.5" stroke={ink} />
      <circle cx="24" cy="9" r="2.2" fill="var(--apricot)" stroke="none" />
    </svg>
  )
}

export function WifiArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <circle cx="14" cy="14" r="11" fill="var(--sky)" stroke={ink} />
      <path d="M8 12.5a8.5 8.5 0 0 1 12 0M10.3 15.3a5 5 0 0 1 7.4 0" stroke={ink} />
      <circle cx="14" cy="18.6" r="1.6" fill="var(--apricot)" stroke="none" />
    </svg>
  )
}

export function PersonArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <circle cx="14" cy="10" r="4.8" fill="var(--apricot-tint)" stroke={ink} />
      <path d="M5 24c.8-4.8 4.4-7.5 9-7.5s8.2 2.7 9 7.5z" fill="var(--pine-tint)" stroke={ink} />
      <circle cx="21.5" cy="7" r="2.4" fill="var(--apricot)" stroke="none" />
    </svg>
  )
}

export function PlugArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <rect x="6" y="8.5" width="16" height="10" rx="4" fill="var(--lavender)" stroke={ink} />
      <path d="M10.5 4v4.5M17.5 4v4.5M14 18.5v5.5" stroke={ink} />
      <circle cx="14" cy="13.5" r="1.8" fill="var(--apricot)" stroke="none" />
    </svg>
  )
}

export function PinArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <path d="M14 25s8-7.2 8-13.5a8 8 0 0 0-16 0C6 17.8 14 25 14 25z" fill="var(--apricot-tint)" stroke={ink} />
      <circle cx="14" cy="11.5" r="3" fill="var(--apricot)" stroke={ink} />
    </svg>
  )
}

export function HashArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <rect x="4" y="4" width="20" height="20" rx="6" fill="var(--butter)" stroke={ink} />
      <path d="M11.5 8.5 10 19.5M18 8.5l-1.5 11M8.5 12.5h12M7.5 16h12" stroke={ink} />
    </svg>
  )
}

export function SunriseArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <path d="M4 19.5h20" stroke={ink} />
      <path d="M8 19.5a6 6 0 0 1 12 0z" fill="var(--butter)" stroke={ink} />
      <path d="M14 5.5v3M6.5 9l2 2M21.5 9l-2 2" stroke={ink} />
      <path d="M8.5 23.5h11" stroke="var(--apricot)" />
    </svg>
  )
}

export function CardArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <rect x="3.5" y="6.5" width="21" height="15" rx="4" fill="var(--lavender)" stroke={ink} />
      <path d="M3.5 11h21" stroke={ink} />
      <rect x="7" y="15" width="6" height="2.6" rx="1.3" fill="var(--apricot)" stroke="none" />
      <path d="M19 4.5a3 3 0 0 1 3 3" stroke={ink} />
    </svg>
  )
}

export function TrendUpArt({ size = 26 }: P) {
  return (
    <svg {...base(size)}>
      <rect x="3.5" y="3.5" width="21" height="21" rx="6.5" fill="var(--apricot-tint)" stroke={ink} />
      <path d="M8 18l4.5-4.5 3 3L20.5 11" stroke={ink} />
      <path d="M17 10.5h3.8v3.8" stroke="var(--apricot)" />
    </svg>
  )
}
