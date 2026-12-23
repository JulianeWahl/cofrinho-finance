import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import type { Monthly } from '../api/types'
import { useChartTheme } from '../lib/chartTheme'
import type { Money as MoneyFx } from '../lib/fx'
import { formatMoney, formatMonth } from '../lib/money'
import { ChartLegend, ChartTable, ChartTooltip, ExpenseHatch, useChartAxes, useSvgId } from './charts'
import { Card, Empty, Money, QueryState, Skeleton } from './ui'
import type { QueryLike } from './ui'

/** Entradas (barra cheia, verde) × saídas (barra listrada, vermelha) dos últimos 12 meses. */
export function MonthlyChart({ query, money }: { query: QueryLike<Monthly>; money: MoneyFx }) {
  return (
    <Card title="Entradas vs. saídas" subtitle="Últimos 12 meses">
      <QueryState
        query={query}
        loading={<Skeleton className="block h-72 w-full rounded-control" />}
        isEmpty={(d) => !d.meses.some((m) => m.entradas > 0 || m.saidas > 0)}
        empty={<Empty>Sem movimentações nos últimos 12 meses.</Empty>}
      >
        {(data) => <Chart data={data} money={money} />}
      </QueryState>
    </Card>
  )
}

function Chart({ data, money }: { data: Monthly; money: MoneyFx }) {
  const theme = useChartTheme()
  const axes = useChartAxes(theme, money.currency)
  const hatch = useSvgId('saidas')
  const cur = money.currency
  const points = data.meses.map((m) => ({
    mes: m.mes,
    entradas: money.value(m.entradas),
    saidas: money.value(m.saidas),
    resultado: money.value(m.resultado),
  }))
  const somaE = points.reduce((t, p) => t + p.entradas, 0)
  const somaS = points.reduce((t, p) => t + p.saidas, 0)
  const pior = points.reduce((a, b) => (b.saidas > a.saidas ? b : a), points[0])
  const resumo =
    `Entradas e saídas dos últimos 12 meses: ${formatMoney(somaE, cur)} de entradas e ${formatMoney(somaS, cur)} de saídas. ` +
    `Mês com mais saídas: ${formatMonth(pior.mes)} (${formatMoney(pior.saidas, cur)}).`

  return (
    <figure>
      <figcaption className="sr-only">{resumo}</figcaption>
      <div className="mb-3">
        <ChartLegend
          items={[
            { key: 'e', label: 'Entradas', swatch: 'income' },
            { key: 's', label: 'Saídas (listradas)', swatch: 'expense' },
          ]}
        />
      </div>
      <div className="h-72">
        <ResponsiveContainer>
          <BarChart data={points} barGap={2} barCategoryGap="24%" margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <defs>
              <ExpenseHatch id={hatch} />
            </defs>
            <CartesianGrid stroke={theme.grid} vertical={false} />
            <XAxis dataKey="mes" tickFormatter={formatMonth} {...axes.x} />
            <YAxis {...axes.y} />
            <Tooltip
              cursor={{ fill: theme.grid, opacity: 0.5 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const p = payload[0].payload as (typeof points)[number]
                return (
                  <ChartTooltip
                    title={formatMonth(p.mes)}
                    currency={cur}
                    rows={[
                      { key: 'e', label: 'Entradas', value: p.entradas, swatch: 'income', sign: 'always' },
                      { key: 's', label: 'Saídas', value: -p.saidas, swatch: 'expense', sign: 'always' },
                      { key: 'r', label: 'Resultado', value: p.resultado, tone: true },
                    ]}
                  />
                )
              }}
            />
            <Bar dataKey="entradas" name="Entradas" fill={theme.income} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="saidas" name="Saídas" fill={`url(#${hatch})`} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartTable
        caption="Entradas, saídas e resultado por mês"
        columns={[
          { key: 'mes', label: 'Mês' },
          { key: 'e', label: 'Entradas', numeric: true },
          { key: 's', label: 'Saídas', numeric: true },
          { key: 'r', label: 'Resultado', numeric: true },
        ]}
        // os meses vazios antes do primeiro lançamento só repetiriam R$ 0,00
        rows={points.slice(Math.max(0, points.findIndex((p) => p.entradas !== 0 || p.saidas !== 0))).map((p) => ({
          key: p.mes,
          cells: {
            mes: formatMonth(p.mes),
            e: <Money value={p.entradas} currency={cur} tone />,
            s: <Money value={-p.saidas} currency={cur} tone />,
            r: <Money value={p.resultado} currency={cur} tone />,
          },
        }))}
        total={{
          e: <Money value={somaE} currency={cur} tone />,
          s: <Money value={-somaS} currency={cur} tone />,
          r: <Money value={somaE - somaS} currency={cur} tone />,
        }}
      />
    </figure>
  )
}
