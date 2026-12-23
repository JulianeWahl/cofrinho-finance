import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import type { SpendingPace } from '../../api/types'
import { useChartTheme } from '../../lib/chartTheme'
import type { Money as MoneyFx } from '../../lib/fx'
import { addMonths, monthName } from '../../lib/month'
import { formatMoney } from '../../lib/money'
import { ChartLegend, ChartTable, ChartTooltip, linhasAcumuladas, useChartAxes, useSvgId } from '../charts'
import { IconTrendDown, IconTrendUp } from '../icons'
import { Badge, Card, Empty, Money, QueryState, Skeleton } from '../ui'
import type { QueryLike } from '../ui'

/** "2026-12" + 7 → "2026-12-07" (dia que não existe no mês curto fica no último). */
function diaIso(mes: string, dia: number): string {
  const [y, m] = mes.split('-').map(Number)
  const ultimo = new Date(y, m, 0).getDate()
  return `${mes}-${String(Math.min(dia, ultimo)).padStart(2, '0')}`
}

/** Gasto acumulado dia a dia: este mês (rosa, área) × mês anterior (cinza tracejado). */
export function PaceChart({ query, money }: { query: QueryLike<SpendingPace>; money: MoneyFx }) {
  const data = query.data
  const anterior = data ? monthName(addMonths(data.mes, -1)) : ''
  return (
    <Card
      title="Ritmo de gastos"
      subtitle={data ? `Acumulado até o dia ${data.diaReferencia}, comparado com ${anterior}` : undefined}
      className="h-full"
    >
      <QueryState
        query={query}
        loading={
          <div className="space-y-3">
            <Skeleton className="h-9 w-40" />
            <Skeleton className="block h-56 w-full rounded-control" />
          </div>
        }
        isEmpty={(d) => d.totalAtual === 0 && d.totalAnterior === 0}
        empty={<Empty>Nenhum gasto neste mês nem no anterior.</Empty>}
      >
        {(d) => <Pace data={d} money={money} anterior={anterior} />}
      </QueryState>
    </Card>
  )
}

function Pace({ data, money, anterior }: { data: SpendingPace; money: MoneyFx; anterior: string }) {
  const theme = useChartTheme()
  const axes = useChartAxes(theme, money.currency)
  const fill = useSvgId('ritmo')
  const cur = money.currency
  const points = data.dias.map((d) => ({
    dia: d.dia,
    atual: d.atual === null ? null : money.value(d.atual),
    anterior: d.anterior === null ? null : money.value(d.anterior),
  }))
  const v = data.variacaoPercentual
  const menos = data.diferenca < 0
  const Seta = menos ? IconTrendDown : IconTrendUp
  const resumo =
    `Até o dia ${data.diaReferencia} foram ${formatMoney(money.value(data.totalAtual), cur)} em gastos; ` +
    `no mesmo ponto de ${anterior}, ${formatMoney(money.value(data.totalAnteriorAteDia), cur)}.`

  return (
    <figure>
      <figcaption className="sr-only">{resumo}</figcaption>
      <div className="mb-3 flex flex-wrap items-end gap-x-4 gap-y-1">
        <p className="text-h1 tabular-nums">
          <Money value={money.value(data.totalAtual)} currency={cur} />
        </p>
        {v !== null && Math.abs(data.diferenca) >= 0.01 && (
          <p className="flex flex-wrap items-center gap-2 pb-1 text-body text-text-muted">
            <Badge tone={menos ? 'positive' : 'warning'} icon={Seta}>
              {menos ? 'menos' : 'mais'} {Math.abs(Math.round(v))}%
            </Badge>
            <span>
              <Money value={money.value(Math.abs(data.diferenca))} currency={cur} /> {menos ? 'a menos' : 'a mais'} que em{' '}
              {anterior}
            </span>
          </p>
        )}
      </div>

      <div className="mb-2">
        <ChartLegend
          items={[
            { key: 'a', label: 'Este mês', swatch: 'brand' },
            { key: 'b', label: <span className="first-letter:uppercase">{anterior}</span>, swatch: 'comparison' },
          ]}
        />
      </div>

      <div className="h-56">
        <ResponsiveContainer>
          <ComposedChart data={points} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={theme.brand} stopOpacity={0.22} />
                <stop offset="100%" stopColor={theme.brand} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke={theme.grid} vertical={false} />
            <XAxis dataKey="dia" interval="preserveStartEnd" minTickGap={16} {...axes.x} />
            <YAxis {...axes.y} />
            <Tooltip
              cursor={{ stroke: theme.axis, strokeDasharray: '3 3' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const p = payload[0].payload as (typeof points)[number]
                const rows = []
                if (p.atual !== null) rows.push({ key: 'a', label: 'Este mês', value: p.atual, swatch: 'brand' as const })
                if (p.anterior !== null)
                  rows.push({
                    key: 'b',
                    label: <span className="first-letter:uppercase">{anterior}</span>,
                    value: p.anterior,
                    swatch: 'comparison' as const,
                  })
                return <ChartTooltip title={`Até o dia ${p.dia}`} currency={cur} rows={rows} />
              }}
            />
            <Line
              dataKey="anterior"
              name={anterior}
              stroke={theme.comparison}
              strokeWidth={2}
              strokeDasharray="5 4"
              dot={false}
              isAnimationActive={false}
              connectNulls
            />
            <Area
              dataKey="atual"
              name="Este mês"
              stroke={theme.brand}
              strokeWidth={2}
              fill={`url(#${fill})`}
              dot={false}
              activeDot={{ r: 4, stroke: theme.surface, strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <ChartTable
        caption={`Gasto acumulado por dia: este mês e ${anterior}`}
        columns={[
          { key: 'dia', label: 'Dia' },
          { key: 'a', label: 'Este mês', numeric: true },
          { key: 'b', label: anterior.charAt(0).toUpperCase() + anterior.slice(1), numeric: true },
        ]}
        rows={linhasAcumuladas(
          // só até hoje: os dias que ainda não chegaram não têm o que comparar
          points
            .filter((p) => p.atual !== null)
            .map((p) => ({ data: diaIso(data.mes, p.dia), comparada: diaIso(addMonths(data.mes, -1), p.dia), a: p.atual, b: p.anterior })),
          (v) => (v === null ? 'sem dado' : <Money value={v} currency={cur} />),
        )}
        total={{
          dia: `Até o dia ${data.diaReferencia}`,
          a: <Money value={money.value(data.totalAtual)} currency={cur} />,
          b: <Money value={money.value(data.totalAnteriorAteDia)} currency={cur} />,
        }}
      />
    </figure>
  )
}
