export function Mark({ className = 'size-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <rect x="4" y="28" width="10" height="14" rx="3" fill="currentColor" opacity="0.45" />
      <rect x="19" y="16" width="10" height="26" rx="3" fill="currentColor" opacity="0.72" />
      <rect x="34" y="6" width="10" height="36" rx="3" fill="currentColor" />
    </svg>
  )
}
