/** The Roof mark: rounded bars that rise and fall into a roof. */
export function RoofGlyph({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={(size * 38) / 48} viewBox="8 17 48 38" className={className} aria-hidden="true">
      <g fill="var(--pine)">
        <rect x="9.5" y="40" width="7" height="13" rx="3.5" />
        <rect x="19" y="31" width="7" height="22" rx="3.5" />
        <rect x="38" y="31" width="7" height="22" rx="3.5" />
        <rect x="47.5" y="40" width="7" height="13" rx="3.5" />
      </g>
      <rect x="28.5" y="19" width="7" height="34" rx="3.5" fill="var(--apricot)" />
    </svg>
  )
}

export function Wordmark({ size = 22 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2" aria-label="Roof">
      <RoofGlyph size={size * 1.25} />
      <span className="font-semibold tracking-tight" style={{ fontSize: size }}>
        Roof
      </span>
    </span>
  )
}
