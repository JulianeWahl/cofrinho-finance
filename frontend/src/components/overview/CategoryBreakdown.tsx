import type { CategoryComparison, Nivel } from '../../api/types'
import { rankCategories } from '../../lib/categoryRanking'
import type { Money } from '../../lib/fx'
import { addMonths, monthName } from '../../lib/month'
import { href } from '../../lib/router'
import { Card, Empty, ErrorMessage, Segmented, Spinner } from '../ui'

const pct = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })

/** Para onde foi o dinheiro: barras por categoria ou grupo, com a variação contra o mês anterior. */
export function CategoryBreakdown({
  data,
  money,
  nivel,
  onNivel,
  isLoading,
  error,
}: {
  data?: CategoryComparison
  money: Money
  nivel: Nivel
  onNivel: (n: Nivel) => void
  isLoading: boolean
  error: unknown
}) {
  const rows = data ? rankCategories(data.categorias, data.total, 7) : []
  const anterior = data ? monthName(addMonths(data.mes, -1)) : ''

  return (
    <Card
      title="Para onde foi o dinheiro"
      subtitle={data ? `${money.format(data.total)} em despesas` : undefined}
      action={
        <Segmented
          label="Agrupar por"
          value={nivel}
          onChange={onNivel}
          options={[
            { value: 'CATEGORIA', label: 'Categorias' },
            { value: 'GRUPO', label: 'Grupos' },
          ]}
        />
      }
      className="h-full"
    >
      {error ? (
        <ErrorMessage error={error} />
      ) : isLoading || !data ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <Empty>Nenhuma despesa neste mês.</Empty>
      ) : (
        <ul className="space-y-3.5">
          {rows.map((r) => {
            const content = (
              <>
                <div className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-lg" aria-hidden>
                    {r.icone ?? '🏷️'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-sm font-semibold">{r.nome}</span>
                      <span className="shrink-0 text-sm font-bold tabular-nums">{money.format(r.atual)}</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-muted">
                      <span>{pct.format(r.percentual)}% do total</span>
                      <Variacao valor={r.variacao} anterior={anterior} />
                    </div>
                  </div>
                </div>
                <div className="mt-2 ml-12 h-1.5 overflow-hidden rounded-full bg-surface-2">
                  <div className="h-full rounded-full bg-brand" style={{ width: `${Math.max(r.barra, 2)}%` }} />
                </div>
              </>
            )
            return (
              <li key={r.categoryId ?? 'outras'}>
                {r.categoryId === null ? (
                  <div>{content}</div>
                ) : (
                  <a
                    href={href('/panorama/extrato', { cat: r.categoryId, mes: data.mes, tipo: 'DESPESA' })}
                    className="-m-1.5 block rounded-xl p-1.5 hover:bg-surface-2/60"
                    title={`Ver as transações de ${r.nome}`}
                  >
                    {content}
                  </a>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

/** ▲ 23% (gastou mais) em âmbar, ▼ em verde, "novo" quando não havia gasto antes. */
function Variacao({ valor, anterior }: { valor: number | null; anterior: string }) {
  if (valor === null) return <span className="font-semibold text-info">novo este mês</span>
  const v = Math.round(valor)
  if (v === 0) return <span>igual a {anterior}</span>
  return (
    <span className={`font-semibold ${v > 0 ? 'text-warning' : 'text-positive'}`} title={`comparado com ${anterior}`}>
      {v > 0 ? '▲' : '▼'} {Math.abs(v)}% vs {anterior.slice(0, 3)}
    </span>
  )
}
