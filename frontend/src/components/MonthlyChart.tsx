import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import type { Monthly } from '../api/types'
import { useChartTheme } from '../lib/chartTheme'
import type { Money } from '../lib/fx'
import { formatMoneyCompact, formatMonth } from '../lib/money'
import { Card, Empty, ErrorMessage, Spinner } from './ui'

export function MonthlyChart({
  data,
  money,
  isLoading,
  error,
}: {
  data?: Monthly
  money: Money
  isLoading: boolean
  error: unknown
}) {
  const theme = useChartTheme()
  const points = (data?.meses ?? []).map((m) => ({
    ...m,
    entradasExib: money.value(m.entradas),
    saidasExib: money.value(m.saidas),
  }))
  const hasData = points.some((p) => p.entradas > 0 || p.saidas > 0)

  return (
    <Card title="Entradas vs. saídas" subtitle="Últimos 12 meses">
      {error ? (
        <ErrorMessage error={error} />
      ) : isLoading ? (
        <Spinner />
      ) : !hasData ? (
        <Empty>Sem movimentações nos últimos 12 meses.</Empty>
      ) : (
        <div className="h-72">
          <ResponsiveContainer>
            <BarChart data={points} barGap={2} barCategoryGap="24%" margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid stroke={theme.grid} vertical={false} />
              <XAxis
                dataKey="mes"
                tickFormatter={formatMonth}
                tick={{ fill: theme.axis, fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: theme.grid }}
              />
              <YAxis
                tickFormatter={(v: number) => formatMoneyCompact(v, money.currency)}
                tick={{ fill: theme.axis, fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={72}
              />
              <Tooltip
                cursor={{ fill: theme.grid, opacity: 0.5 }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  const p = payload[0].payload as (typeof points)[number]
                  return (
                    <div className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs shadow-md dark:border-zinc-700 dark:bg-zinc-900">
                      <p className="mb-1 font-medium">{formatMonth(p.mes)}</p>
                      <p className="flex items-center gap-1.5 tabular-nums">
                        <span className="size-2 rounded-sm" style={{ background: theme.series[0] }} />
                        Entradas: {money.format(p.entradas)}
                      </p>
                      <p className="flex items-center gap-1.5 tabular-nums">
                        <span className="size-2 rounded-sm" style={{ background: theme.series[1] }} />
                        Saídas: {money.format(p.saidas)}
                      </p>
                      <p className="mt-1 tabular-nums text-zinc-500">Resultado: {money.format(p.resultado)}</p>
                    </div>
                  )
                }}
              />
              <Legend
                verticalAlign="top"
                align="right"
                iconType="square"
                iconSize={10}
                wrapperStyle={{ fontSize: 12, paddingBottom: 8, color: theme.text }}
                formatter={(value: string) => <span style={{ color: theme.text }}>{value}</span>}
              />
              <Bar dataKey="entradasExib" name="Entradas" fill={theme.series[0]} radius={[4, 4, 0, 0]} isAnimationActive={false} />
              <Bar dataKey="saidasExib" name="Saídas" fill={theme.series[1]} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  )
}
