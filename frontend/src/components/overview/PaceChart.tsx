import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import type { SpendingPace } from '../../api/types'
import { useChartTheme } from '../../lib/chartTheme'
import type { Money } from '../../lib/fx'
import { addMonths, monthName } from '../../lib/month'
import { formatMoney, formatMoneyCompact } from '../../lib/money'
import { Badge, Card, Empty, ErrorMessage, Spinner } from '../ui'

/** Gasto acumulado dia a dia: este mês (rosa, área) × mês anterior (tracejado). */
export function PaceChart({
  data,
  money,
  isLoading,
  error,
}: {
  data?: SpendingPace
  money: Money
  isLoading: boolean
  error: unknown
}) {
  const theme = useChartTheme()
  const anterior = data ? monthName(addMonths(data.mes, -1)) : ''
  const points = (data?.dias ?? []).map((d) => ({
    dia: d.dia,
    atual: d.atual === null ? null : money.value(d.atual),
    anterior: d.anterior === null ? null : money.value(d.anterior),
  }))
  const v = data?.variacaoPercentual ?? null
  const menos = (data?.diferenca ?? 0) < 0

  return (
    <Card
      title="Ritmo de gastos"
      subtitle={data ? `Acumulado até o dia ${data.diaReferencia}, comparado com ${anterior}` : undefined}
      className="h-full"
    >
      {error ? (
        <ErrorMessage error={error} />
      ) : isLoading || !data ? (
        <Spinner />
      ) : data.totalAtual === 0 && data.totalAnterior === 0 ? (
        <Empty>Nenhum gasto neste mês nem no anterior.</Empty>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-end gap-x-4 gap-y-1">
            <p className="text-3xl font-extrabold tracking-tight tabular-nums">{money.format(data.totalAtual)}</p>
            {v !== null && Math.abs(data.diferenca) >= 0.01 && (
              <p className="flex items-center gap-2 pb-1 text-sm text-muted">
                <Badge tone={menos ? 'positive' : 'warning'}>
                  {menos ? '▼' : '▲'} {Math.abs(Math.round(v))}%
                </Badge>
                {money.format(Math.abs(data.diferenca))} {menos ? 'a menos' : 'a mais'} que em {anterior}
              </p>
            )}
          </div>

          <div className="mb-2 flex gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded" style={{ background: theme.brand }} /> Este mês
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-4 border-t-2 border-dashed" style={{ borderColor: theme.axis }} />
              <span className="first-letter:uppercase">{anterior}</span>
            </span>
          </div>

          <div className="h-56">
            <ResponsiveContainer>
              <ComposedChart data={points} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="paceFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={theme.brand} stopOpacity={0.22} />
                    <stop offset="100%" stopColor={theme.brand} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={theme.grid} vertical={false} />
                <XAxis
                  dataKey="dia"
                  tick={{ fill: theme.axis, fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: theme.grid }}
                  interval="preserveStartEnd"
                  minTickGap={16}
                />
                <YAxis
                  tickFormatter={(n: number) => formatMoneyCompact(n, money.currency)}
                  tick={{ fill: theme.axis, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={70}
                />
                <Tooltip
                  cursor={{ stroke: theme.axis, strokeDasharray: '3 3' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null
                    const p = payload[0].payload as (typeof points)[number]
                    return (
                      <div className="rounded-xl border border-line bg-surface px-3 py-2 text-xs shadow-card">
                        <p className="mb-1 font-semibold">Até o dia {p.dia}</p>
                        {p.atual !== null && <p className="tabular-nums">Este mês: {formatMoney(p.atual, money.currency)}</p>}
                        {p.anterior !== null && (
                          <p className="tabular-nums text-muted">
                            <span className="capitalize">{anterior}</span>: {formatMoney(p.anterior, money.currency)}
                          </p>
                        )}
                      </div>
                    )
                  }}
                />
                <Line
                  dataKey="anterior"
                  stroke={theme.axis}
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={false}
                  isAnimationActive={false}
                  connectNulls
                />
                <Area
                  dataKey="atual"
                  stroke={theme.brand}
                  strokeWidth={2.5}
                  fill="url(#paceFill)"
                  dot={false}
                  activeDot={{ r: 4, stroke: theme.surface, strokeWidth: 2 }}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </Card>
  )
}

