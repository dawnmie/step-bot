import { useId } from 'react'

function svgId(prefix: string, raw: string) {
  return `${prefix}-${raw.replace(/:/g, '')}`
}

export function StepMascot({ className = 'size-28' }: { className?: string }) {
  const raw = useId()
  const body = svgId('mascot-body', raw)
  const badge = svgId('mascot-badge', raw)
  const gloss = svgId('mascot-gloss', raw)

  return (
    <svg viewBox="0 0 128 128" className={`mascot-depth ${className}`} aria-hidden="true">
      <defs>
        <radialGradient id={body} cx="36%" cy="30%" r="78%">
          <stop offset="0%" stopColor="#ffd0b8" />
          <stop offset="42%" stopColor="#ff8a5b" />
          <stop offset="100%" stopColor="#e15a32" />
        </radialGradient>
        <radialGradient id={badge} cx="34%" cy="28%" r="80%">
          <stop offset="0%" stopColor="#8df3c2" />
          <stop offset="48%" stopColor="#3ecf8e" />
          <stop offset="100%" stopColor="#1ea56b" />
        </radialGradient>
        <linearGradient id={gloss} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <ellipse cx="62" cy="108" rx="30" ry="6" fill="#c97858" opacity="0.22" />
      <circle cx="58" cy="58" r="46" fill={`url(#${body})`} />
      <ellipse cx="46" cy="34" rx="20" ry="11" fill={`url(#${gloss})`} />
      <ellipse cx="42" cy="56" rx="8.2" ry="10.2" fill="#fff8f4" />
      <ellipse cx="72" cy="56" rx="8.2" ry="10.2" fill="#fff8f4" />
      <ellipse cx="43.2" cy="57.2" rx="3.3" ry="4.3" fill="#3a2a24" />
      <ellipse cx="73.2" cy="57.2" rx="3.3" ry="4.3" fill="#3a2a24" />
      <circle cx="44.4" cy="55.4" r="1.15" fill="#fff" />
      <circle cx="74.4" cy="55.4" r="1.15" fill="#fff" />
      <path d="M48 74c4 5 16 5 22 0" fill="none" stroke="#fff8f4" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="98" cy="96" r="18" fill={`url(#${badge})`} />
      <circle cx="98" cy="96" r="17" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.4" />
      <ellipse cx="92" cy="89" rx="6" ry="3.2" fill="#fff" opacity="0.35" />
      <path
        d="M88 102h8v-6h8v-6h8"
        fill="none"
        stroke="#fff"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function FaceTile({ color, className = 'size-12' }: { color: string; className?: string }) {
  const raw = useId()
  const shade = svgId('face', raw)
  const gloss = svgId('face-gloss', raw)

  return (
    <svg viewBox="0 0 48 48" className={`face-depth ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id={shade} x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.38" />
          <stop offset="46%" stopColor="#fff" stopOpacity="0" />
          <stop offset="100%" stopColor="#000" stopOpacity="0.18" />
        </linearGradient>
        <linearGradient id={gloss} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="42" height="42" rx="14" fill={color} />
      <rect x="3" y="3" width="42" height="42" rx="14" fill={`url(#${shade})`} />
      <ellipse cx="18" cy="12" rx="10" ry="5" fill={`url(#${gloss})`} />
      <ellipse cx="17.2" cy="21.2" rx="3.15" ry="4" fill="#fffaf6" />
      <ellipse cx="30.2" cy="21.2" rx="3.15" ry="4" fill="#fffaf6" />
      <ellipse cx="17.7" cy="21.7" rx="1.35" ry="1.75" fill="#2c241f" />
      <ellipse cx="30.7" cy="21.7" rx="1.35" ry="1.75" fill="#2c241f" />
      <circle cx="18.2" cy="20.9" r="0.5" fill="#fff" />
      <circle cx="31.2" cy="20.9" r="0.5" fill="#fff" />
      <path d="M19.2 29.2c2.4 2.3 7.2 2.3 9.6 0" fill="none" stroke="#fffaf6" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}
