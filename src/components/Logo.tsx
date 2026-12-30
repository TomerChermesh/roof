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

/**
 * "Roof" with the mark's five bars standing over the "oo", like a roof.
 * Proportions are in em, tuned to Fredoka 600.
 */
export function Wordmark({ size = 22 }: { size?: number }) {
  const w = size * 0.86
  const h = size * 0.36
  const heights = [0.36, 0.66, 1, 0.66, 0.36]
  const gap = w * 0.1
  const bw = (w - gap * 4) / 5
  return (
    <span dir="ltr" className="font-display inline-flex items-baseline font-semibold text-ink" style={{ fontSize: size, lineHeight: 1, letterSpacing: '-0.01em' }} role="img" aria-label="Roof">
      <span aria-hidden="true">R</span>
      <span className="relative inline-block" aria-hidden="true">
        oo
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="absolute left-1/2 -translate-x-1/2" style={{ top: size * 0.3 - h }}>
          {heights.map((hh, i) => (
            <rect key={i} x={i * (bw + gap)} y={h - h * hh} width={bw} height={h * hh} rx={bw / 2} fill={i === 2 ? 'var(--apricot)' : 'var(--pine)'} />
          ))}
        </svg>
      </span>
      <span aria-hidden="true">f</span>
    </span>
  )
}
