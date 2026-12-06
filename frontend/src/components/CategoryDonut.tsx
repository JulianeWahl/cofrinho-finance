import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'

import type { ByCategory, Category } from '../api/types'
import { useChartTheme } from '../lib/chartTheme'
import { buildSlices } from '../lib/donut'
import type { Slice } from '../lib/donut'
import type { Money } from '../lib/fx'
import { Card, Empty, ErrorMessage, Spinner } from './ui'

const pct = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

export function CategoryDonut({
  data,
  categories,
  money,
  isLoading,
  error,
}: {
  data?: ByCategory
  categories: Category[]
  money: Money
  isLoading: boolean
  error: unknown
}) {
  const theme = useChartTheme()
  const slices = data
    ? buildSlices(data.categorias, categories.filter((c) => c.tipo === data.tipo), theme.series.length)
    : []
  const colorOf = (s: Slice) => (s.colorSlot === null ? theme.other : theme.series[s.colorSlot])

  return (
    <Card title="Gastos por categoria" subtitle="Mês corrente">
      {error ? (
        <ErrorMessage error={error} />
      ) : isLoading ? (
        <Spinner />
      ) : slices.length === 0 ? (
        <Empty>Nenhum gasto neste mês.</Empty>
      ) : (
        <div className="flex flex-col items-center gap-4 sm:flex-row">
          <div className="relative h-52 w-52 shrink-0">
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="total"
                  nameKey="nome"
                  innerRadius="62%"
                  outerRadius="100%"
                  paddingAngle={slices.length > 1 ? 1 : 0}
                  stroke={theme.surface}
                  strokeWidth={2}
                  isAnimationActive={false}
                >
                  {slices.map((s) => (
                    <Cell key={s.key} fill={colorOf(s)} />
                  ))}
                </Pie>
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null
                    const s = payload[0].payload as Slice
                    return (
                      <div className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs shadow-md dark:border-zinc-700 dark:bg-zinc-900">
                        <p className="font-medium">{s.nome}</p>
                        <p className="tabular-nums">
                          {money.format(s.total)} · {pct.format(s.percentual)}%
                        </p>
                      </div>
                    )
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xs text-zinc-500 dark:text-zinc-400">Total</span>
              <span className="text-base font-semibold tabular-nums">{money.format(data!.total)}</span>
            </div>
          </div>

          {/* Legenda = tabela: identidade nunca só pela cor, valores sempre visíveis */}
          <ul className="w-full space-y-1.5 text-sm">
            {slices.map((s) => (
              <li key={s.key} className="flex items-center gap-2">
                <span className="size-3 shrink-0 rounded-sm" style={{ background: colorOf(s) }} aria-hidden />
                <span className="min-w-0 flex-1 truncate">{s.nome}</span>
                <span className="tabular-nums text-zinc-500 dark:text-zinc-400">{pct.format(s.percentual)}%</span>
                <span className="w-28 text-right font-medium tabular-nums">{money.format(s.total)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}
