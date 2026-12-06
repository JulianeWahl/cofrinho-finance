import type { Summary } from '../api/types'
import type { Money } from '../lib/fx'
import { formatDate } from '../lib/money'
import { Card, ErrorMessage } from './ui'

export function KpiCards({
  summary,
  money,
  isLoading,
  error,
}: {
  summary?: Summary
  money: Money
  isLoading: boolean
  error: unknown
}) {
  if (error) return <ErrorMessage error={error} />

  const periodo = summary ? `${formatDate(summary.from)} – ${formatDate(summary.to)}` : ''
  const items = [
    { label: 'Saldo atual', value: summary?.saldo, hint: summary ? `até ${formatDate(summary.to)}` : '' },
    { label: 'Entradas do mês', value: summary?.totalEntradas, hint: periodo, sign: '+' },
    { label: 'Saídas do mês', value: summary?.totalSaidas, hint: periodo, sign: '−' },
  ]

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {items.map((it) => (
        <Card key={it.label}>
          <p className="text-xs font-medium tracking-wide text-muted uppercase dark:text-faint">{it.label}</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums sm:text-3xl" aria-busy={isLoading}>
            {isLoading || it.value === undefined ? (
              <span className="inline-block h-8 w-36 animate-pulse rounded-md bg-surface-2" />
            ) : (
              <>
                {it.sign && it.value > 0 && <span className="mr-0.5 text-faint">{it.sign}</span>}
                {money.format(it.value)}
              </>
            )}
          </p>
          <p className="mt-1 text-xs text-muted">{it.hint}</p>
        </Card>
      ))}
    </div>
  )
}
