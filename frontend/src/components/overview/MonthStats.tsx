import type { Summary } from '../../api/types'
import type { Money } from '../../lib/fx'
import { formatDate } from '../../lib/money'
import { ErrorMessage, Skeleton } from '../ui'

/** Saldo no fim do mês, o que entrou, o que saiu e o que sobrou. */
export function MonthStats({
  summary,
  money,
  isLoading,
  error,
  hoje,
}: {
  hoje: string
  summary?: Summary
  money: Money
  isLoading: boolean
  error: unknown
}) {
  if (error) return <ErrorMessage error={error} />

  const r = summary?.resultado ?? 0
  const items = [
    {
      label: 'Saldo',
      value: summary?.saldo,
      hint: !summary ? '' : summary.to === hoje ? 'hoje' : `em ${formatDate(summary.to)}`,
      tone: '',
    },
    { label: 'Entrou', value: summary?.totalEntradas, hint: summary?.to === hoje ? 'no mês, até hoje' : 'receitas do mês', tone: '' },
    { label: 'Saiu', value: summary?.totalSaidas, hint: summary?.to === hoje ? 'no mês, até hoje' : 'despesas do mês', tone: '' },
    {
      label: r >= 0 ? 'Sobrou' : 'Faltou',
      value: summary ? Math.abs(r) : undefined,
      hint: r >= 0 ? 'entradas − saídas' : 'saídas passaram as entradas',
      tone: !summary || r === 0 ? '' : r > 0 ? 'text-positive' : 'text-negative',
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map((it) => (
        <div key={it.label} className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
          <p className="text-xs font-semibold text-muted">{it.label}</p>
          <p className={`mt-1.5 truncate text-lg font-extrabold tracking-tight tabular-nums sm:text-2xl ${it.tone}`}>
            {isLoading || it.value === undefined ? <Skeleton className="h-7 w-28" /> : money.format(it.value)}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-muted">{it.hint}</p>
        </div>
      ))}
    </div>
  )
}
