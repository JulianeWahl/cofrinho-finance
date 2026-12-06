import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import type { DailyBalance } from '../api/types'
import { useChartTheme } from '../lib/chartTheme'
import type { Money } from '../lib/fx'
import { formatDate, formatDayMonth, formatMoneyCompact } from '../lib/money'
import { Card, Empty, ErrorMessage, Spinner } from './ui'

export function DailyBalanceChart({
  data,
  money,
  isLoading,
  error,
}: {
  data?: DailyBalance
  money: Money
  isLoading: boolean
  error: unknown
}) {
  const theme = useChartTheme()
  const points = (data?.dias ?? []).map((d) => ({ ...d, saldoExib: money.value(d.saldo) }))

  return (
    <Card title="Saldo diário" subtitle="Últimos 30 dias, saldo no fim de cada dia">
      {error ? (
        <ErrorMessage error={error} />
      ) : isLoading ? (
        <Spinner />
      ) : points.length === 0 ? (
        <Empty>Sem dados.</Empty>
      ) : (
        <div className="h-64">
          <ResponsiveContainer>
            <LineChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid stroke={theme.grid} vertical={false} />
              <XAxis
                dataKey="data"
                tickFormatter={formatDayMonth}
                tick={{ fill: theme.axis, fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: theme.grid }}
                minTickGap={24}
              />
              <YAxis
                tickFormatter={(v: number) => formatMoneyCompact(v, money.currency)}
                tick={{ fill: theme.axis, fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={72}
                domain={['auto', 'auto']}
              />
              <Tooltip
                cursor={{ stroke: theme.axis, strokeDasharray: '3 3' }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  const p = payload[0].payload as (typeof points)[number]
                  return (
                    <div className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs shadow-md dark:border-zinc-700 dark:bg-zinc-900">
                      <p className="font-medium">{formatDate(p.data)}</p>
                      <p className="tabular-nums">Saldo: {money.format(p.saldo)}</p>
                      {p.entradas > 0 && <p className="tabular-nums text-zinc-500">Entradas: {money.format(p.entradas)}</p>}
                      {p.saidas > 0 && <p className="tabular-nums text-zinc-500">Saídas: {money.format(p.saidas)}</p>}
                    </div>
                  )
                }}
              />
              <Line
                type="monotone"
                dataKey="saldoExib"
                name="Saldo"
                stroke={theme.series[0]}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 5, stroke: theme.surface, strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  )
}
