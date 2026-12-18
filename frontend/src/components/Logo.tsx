/** O gatinho-cofrinho: gato de traço com fenda de moeda na cabeça. Usa a cor do texto do tema. */
export function CatMark({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={`text-text ${className}`} aria-hidden>
      <circle cx="16" cy="4.2" r="2.3" className="fill-mascot-coin"/>
      <path d="M7.2 13.2 8.4 5.8l4.3 3.9Q16 8.8 19.3 9.7l4.3-3.9 1.2 7.4Q27 16 26.2 19.6 24.8 26 16 26T5.8 19.6Q5 16 7.2 13.2Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/>
      <rect x="13.4" y="11.6" width="5.2" height="1.5" rx=".75" className="fill-mascot-blush"/>
      <path d="M10.6 17.4q1.5-1.7 3 0M18.4 17.4q1.5-1.7 3 0" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
      <path d="M15 19.2h2l-1 1.1Z" className="fill-mascot-blush"/>
      <path d="M16 20.3q-.9 1.2-2 .5M16 20.3q.9 1.2 2 .5" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
      <circle cx="10.4" cy="20.4" r="1.3" className="fill-mascot-blush" opacity=".45"/><circle cx="21.6" cy="20.4" r="1.3" className="fill-mascot-blush" opacity=".45"/>
      <path d="M2.8 18.6h3.4M3.2 21.4l3-.9M25.8 18.6h3.4M25.8 20.5l3 .9" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" opacity=".8"/>
    </svg>
  )
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <CatMark className="size-9 shrink-0" />
      {!compact && (
        <span className="leading-tight">
          <span className="block text-title font-extrabold tracking-tight">cofrinho</span>
          <span className="block text-caption text-text-muted">suas finanças, sem drama</span>
        </span>
      )}
    </span>
  )
}
