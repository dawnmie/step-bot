export function StepMascot({ className = 'size-28' }: { className?: string }) {
  return (
    <svg viewBox="0 0 128 128" className={className} aria-hidden="true">
      <circle cx="58" cy="58" r="46" fill="#ff8a5b" />
      <ellipse cx="42" cy="56" rx="8" ry="10" fill="#fff8f4" />
      <ellipse cx="72" cy="56" rx="8" ry="10" fill="#fff8f4" />
      <ellipse cx="44" cy="58" rx="3.2" ry="4.2" fill="#3a2a24" />
      <ellipse cx="74" cy="58" rx="3.2" ry="4.2" fill="#3a2a24" />
      <path d="M48 74c4 5 16 5 22 0" fill="none" stroke="#fff8f4" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="98" cy="98" r="18" fill="#3ecf8e" />
      <path
        d="M88 104h8v-6h8v-6h8"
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
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center rounded-[18px] ${className}`}
      style={{ background: color }}
      aria-hidden="true"
    >
      <span className="absolute top-[38%] left-[28%] h-2.5 w-1.5 rounded-full bg-white/95" />
      <span className="absolute top-[38%] right-[28%] h-2.5 w-1.5 rounded-full bg-white/95" />
    </span>
  )
}
