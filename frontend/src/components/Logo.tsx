/** O porquinho do cofrinho. Usa as cores do tema (claro/escuro). */
export function PiggyMark({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="9" className="fill-brand" />
      <circle cx="16" cy="7.2" r="3.2" fill="#f2bd55" />
      <path d="M9.2 13.4 8 9.6l4 2.2z" fill="#fff" />
      <ellipse cx="15.5" cy="18.5" rx="9.5" ry="7" fill="#fff" />
      <rect x="13" y="12.6" width="6" height="1.8" rx=".9" className="fill-brand" />
      <ellipse cx="25" cy="18.6" rx="2.4" ry="2.8" fill="#fde4ec" />
      <circle cx="20.6" cy="16.6" r="1.1" fill="#221a1e" />
      <rect x="9.5" y="23.5" width="3" height="4" rx="1.2" fill="#fff" />
      <rect x="17.5" y="23.5" width="3" height="4" rx="1.2" fill="#fff" />
    </svg>
  )
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <PiggyMark className="size-9 shrink-0" />
      {!compact && (
        <span className="leading-tight">
          <span className="block text-[17px] font-extrabold tracking-tight">cofrinho</span>
          <span className="block text-[11px] font-medium text-muted">suas finanças, sem drama</span>
        </span>
      )}
    </span>
  )
}
