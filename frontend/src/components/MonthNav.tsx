import { addMonths, currentMonth, monthLabel } from '../lib/month'
import { IconChevronLeft, IconChevronRight } from './icons'

/** ‹ dezembro de 2026 › — não deixa passar do mês corrente. */
export function MonthNav({ value, onChange }: { value: string; onChange: (m: string) => void }) {
  const atual = currentMonth()
  const isCurrent = value >= atual
  const btn = 'rounded-full p-1.5 text-muted hover:bg-surface-2 hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent'
  return (
    <div className="inline-flex items-center gap-1 rounded-full border border-line bg-surface p-1 shadow-card">
      <button type="button" className={btn} onClick={() => onChange(addMonths(value, -1))} aria-label="Mês anterior">
        <IconChevronLeft className="size-4" />
      </button>
      <span className="min-w-36 text-center text-sm font-semibold first-letter:uppercase" aria-live="polite">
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
          className="ml-1 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand-strong"
        >
          Hoje
        </button>
      )}
    </div>
  )
}
