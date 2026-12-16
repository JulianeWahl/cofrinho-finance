import { addMonths, currentMonth, monthLabel } from '../lib/month'
import { IconChevronLeft, IconChevronRight } from './icons'

/** ‹ dezembro de 2026 › — não deixa passar do mês corrente. */
export function MonthNav({ value, onChange }: { value: string; onChange: (m: string) => void }) {
  const atual = currentMonth()
  const isCurrent = value >= atual
  const btn =
    'hit-44 flex size-8 items-center justify-center rounded-full text-text-muted transition-colors duration-fast hover:bg-fill hover:text-text disabled:opacity-40 disabled:hover:bg-transparent'
  return (
    <div className="inline-flex items-center gap-1 rounded-full border border-border bg-surface p-1 shadow-raised">
      <button type="button" className={btn} onClick={() => onChange(addMonths(value, -1))} aria-label="Mês anterior">
        <IconChevronLeft className="size-4" />
      </button>
      <span className="min-w-36 text-center text-body font-semibold first-letter:uppercase" aria-live="polite">
        {monthLabel(value)}
      </span>
      <button
        type="button"
        className={btn}
        onClick={() => onChange(addMonths(value, 1))}
        disabled={isCurrent}
        aria-label="Próximo mês"
      >
        <IconChevronRight className="size-4" />
      </button>
      {!isCurrent && (
        <button
          type="button"
          onClick={() => onChange(atual)}
          className="hit-44 ml-1 h-8 rounded-full bg-brand-soft px-3 text-caption font-semibold text-brand-text transition-colors duration-fast hover:bg-fill"
        >
          Hoje
        </button>
      )}
    </div>
  )
}
