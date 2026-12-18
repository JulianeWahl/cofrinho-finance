import { Area, CartesianGrid, ComposedChart, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { ChartLegend, ChartTable, ChartTooltip, useChartAxes, useSvgId } from '../../components/charts'
import { IconCalendar, IconTrendUp } from '../../components/icons'
import { Badge, Card, Money, PageHeader, Progress } from '../../components/ui'
import { useChartTheme } from '../../lib/chartTheme'
import { formatMoney } from '../../lib/money'
import { monthName } from '../../lib/month'
import {
  CONTAS,
  EUR_EM_BRL,
  PATRIMONIO,
  RESERVA,
  VENCIMENTOS,
  evolucao,
  investimentosEmBrl,
  rendimento,
} from '../../lib/previa/anaDemo'
import { PreviewBadge } from './PreviewBadge'

const pct1 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })
const pct0 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })
/** "2026-12" → "dez/26" */
const mesCurto = (ym: string) => `${monthName(ym).slice(0, 3)}/${ym.slice(2, 4)}`

/**
 * Prévia da tela Patrimônio, com dados fictícios (lib/previa/anaDemo.ts). Serve para ver
 * a tela antes de construir; nada aqui chama o backend.
 */
export function PatrimonioPreview() {
  return (
    <div className="space-y-4">
      <PageHeader title="Patrimônio" subtitle="Tudo o que é seu, em reais e em euros, num lugar só." />
      <PreviewBadge />
      {/* no celular, uma coluna na ordem do código; no computador, 2/3 + 1/3 */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-3">
          <Evolucao />
        </div>
        <div className="lg:col-start-3 lg:row-start-2">
          <Reserva />
        </div>
        <div className="lg:col-span-2 lg:col-start-1 lg:row-start-2">
          <PorTipo />
        </div>
        <div className="lg:col-span-2">
          <Rendimento />
        </div>
        <div className="flex flex-col gap-4">
          <Exposicao />
          <Vencimentos />
        </div>
      </div>
    </div>
  )
}

function Evolucao() {
  const theme = useChartTheme()
  const axes = useChartAxes(theme, 'BRL')
  const fill = useSvgId('patrimonio')
  const pontos = evolucao()
  const anterior = pontos[pontos.length - 2].valor
  const variacao = PATRIMONIO.totalBrl - anterior
  // marcas redondas de 10 em 10 mil: rótulos curtos ("R$ 120 mil") que cabem no eixo
  const passo = 10_000
  const valores = pontos.map((p) => p.valor)
  const piso = Math.floor(Math.min(...valores) / passo) * passo
  const teto = Math.ceil(Math.max(...valores) / passo) * passo
  const marcas = Array.from({ length: (teto - piso) / passo + 1 }, (_, i) => piso + i * passo)
  return (
    <Card>
      <h2 className="text-caption font-semibold text-text-muted">Patrimônio</h2>
      <div className="mt-1 flex flex-wrap items-end gap-x-4 gap-y-1">
        <p className="text-display tabular-nums">
          <Money value={PATRIMONIO.totalBrl} currency="BRL" />
        </p>
        <p className="pb-1.5">
          <Badge tone="positive" icon={IconTrendUp}>
            <Money value={variacao} currency="BRL" sign="always" /> no mês
          </Badge>
        </p>
      </div>
      <p className="mt-1 text-body text-text-muted">
        inclui <Money value={PATRIMONIO.eur} currency="EUR" className="font-semibold text-text" />, contados a{' '}
        {formatMoney(EUR_EM_BRL, 'BRL')} por euro
      </p>

      <figure className="mt-5">
        <figcaption className="mb-2 text-caption text-text-muted">Evolução nos últimos 12 meses</figcaption>
        <div className="h-56">
          <ResponsiveContainer>
            <ComposedChart data={pontos} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={theme.brand} stopOpacity={0.22} />
                  <stop offset="100%" stopColor={theme.brand} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={theme.grid} vertical={false} />
              <XAxis dataKey="mes" tickFormatter={mesCurto} interval="preserveStartEnd" minTickGap={16} {...axes.x} />
              <YAxis {...axes.y} domain={[piso, teto]} ticks={marcas} />
              <Tooltip
                cursor={{ stroke: theme.axis, strokeDasharray: '3 3' }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  const p = payload[0].payload as (typeof pontos)[number]
                  return <ChartTooltip title={mesCurto(p.mes)} currency="BRL" rows={[{ key: 'v', label: 'Patrimônio', value: p.valor, swatch: 'brand' }]} />
                }}
              />
              <Area
                dataKey="valor"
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
          caption="Patrimônio no fim de cada mês"
          columns={[
            { key: 'mes', label: 'Mês' },
            { key: 'v', label: 'Patrimônio', numeric: true },
          ]}
          rows={pontos.map((p) => ({ key: p.mes, cells: { mes: mesCurto(p.mes), v: <Money value={p.valor} currency="BRL" /> } }))}
        />
      </figure>
    </Card>
  )
}

function Reserva() {
  const meses = RESERVA.valor / RESERVA.gastoMensal
  const passou = meses >= RESERVA.metaMeses
  return (
    <Card title="Reserva de emergência" className="h-full">
      <p className="text-h1 tabular-nums">cobre {pct1.format(meses)} meses</p>
      <p className="mt-1 text-body text-text-muted">
        <Money value={RESERVA.valor} currency="BRL" /> guardados, para um gasto médio de{' '}
        <Money value={RESERVA.gastoMensal} currency="BRL" /> por mês.
      </p>
      <div className="mt-4 space-y-1.5">
        <Progress value={(meses / RESERVA.metaMeses) * 100} tone={passou ? 'positive' : 'brand'} label={`Reserva: ${pct1.format(meses)} de ${RESERVA.metaMeses} meses da meta`} />
        <p className="text-caption text-text-muted">
          Meta: {RESERVA.metaMeses} meses. {passou ? 'Já passou da meta.' : `Faltam ${pct1.format(RESERVA.metaMeses - meses)} meses.`}
        </p>
      </div>
    </Card>
  )
}

function PorTipo() {
  const itens = investimentosEmBrl()
  const maior = itens[0].emBrl
  const total = itens.reduce((s, i) => s + i.emBrl, 0)
  return (
    <Card title="Investimentos por tipo" subtitle={<>Somam {formatMoney(total, 'BRL')}, com o euro em reais</>} className="h-full">
      <ul className="space-y-4">
        {itens.map((i) => (
          <li key={i.tipo}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
              <span className="text-body font-semibold">
                {i.tipo}
                {i.moeda === 'EUR' && <span className="ml-1.5 font-normal text-text-muted">em euro</span>}
              </span>
              <span className="text-right text-body font-semibold tabular-nums">
                <Money value={i.valor} currency={i.moeda} />
                <span className="ml-2 text-caption font-normal text-text-muted">{pct0.format((i.emBrl / total) * 100)}%</span>
              </span>
            </div>
            <Progress value={(i.emBrl / maior) * 100} label={`${i.tipo}: ${pct0.format((i.emBrl / total) * 100)}% dos investimentos`} />
          </li>
        ))}
      </ul>
    </Card>
  )
}

function Rendimento() {
  const theme = useChartTheme()
  const axes = useChartAxes(theme, 'BRL')
  const pontos = rendimento()
  const fim = pontos[pontos.length - 1]
  const ganho = (v: number) => `${v >= 100 ? '+' : '−'}${pct1.format(Math.abs(v - 100))}%`
  // eixo de 3 em 3 pontos percentuais, a partir do começo (0%)
  const teto = Math.ceil((Math.max(...pontos.map((p) => Math.max(p.carteira, p.cdi))) - 100) / 3) * 3 + 100
  const marcas = Array.from({ length: (teto - 100) / 3 + 1 }, (_, i) => 100 + i * 3)
  return (
    <Card
      title="Rendimento × CDI"
      subtitle="Quanto os investimentos renderam nos últimos 12 meses, comparado com o CDI"
      className="h-full"
    >
      <p className="mb-3 text-body text-text-muted">
        Seus investimentos: <strong className="text-text">{ganho(fim.carteira)}</strong>. CDI:{' '}
        <strong className="text-text">{ganho(fim.cdi)}</strong>.
      </p>
      <div className="mb-2">
        <ChartLegend
          items={[
            { key: 'c', label: 'Seus investimentos', swatch: 'brand' },
            { key: 'd', label: 'CDI', swatch: 'comparison' },
          ]}
        />
      </div>
      <div className="h-52">
        <ResponsiveContainer>
          <LineChart data={pontos} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={theme.grid} vertical={false} />
            <XAxis dataKey="mes" tickFormatter={mesCurto} interval="preserveStartEnd" minTickGap={16} {...axes.x} />
            {/* percentual não é valor em dinheiro: continua visível com "esconder valores" */}
            <YAxis
              domain={[100, teto]}
              ticks={marcas}
              tick={axes.x.tick}
              tickLine={false}
              axisLine={false}
              width={48}
              tickFormatter={(v: number) => (v === 100 ? '0%' : `+${v - 100}%`)}
            />
            <Tooltip
              cursor={{ stroke: theme.axis, strokeDasharray: '3 3' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const p = payload[0].payload as (typeof pontos)[number]
                return (
                  <div className="rounded-control border border-border bg-surface-overlay px-3 py-2.5 text-caption shadow-overlay">
                    <p className="mb-1 font-semibold">{mesCurto(p.mes)}</p>
                    <p>Seus investimentos: {ganho(p.carteira)}</p>
                    <p>CDI: {ganho(p.cdi)}</p>
                  </div>
                )
              }}
            />
            <Line dataKey="cdi" stroke={theme.comparison} strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
            <Line
              dataKey="carteira"
              stroke={theme.brand}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, stroke: theme.surface, strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ChartTable
        caption="Rendimento acumulado por mês: seus investimentos e o CDI"
        columns={[
          { key: 'mes', label: 'Mês' },
          { key: 'c', label: 'Seus investimentos', numeric: true },
          { key: 'd', label: 'CDI', numeric: true },
        ]}
        rows={pontos.map((p) => ({ key: p.mes, cells: { mes: mesCurto(p.mes), c: ganho(p.carteira), d: ganho(p.cdi) } }))}
      />
    </Card>
  )
}

function Exposicao() {
  const brl = (PATRIMONIO.brl / PATRIMONIO.totalBrl) * 100
  const eur = 100 - brl
  return (
    <Card title="Reais × euros">
      {/* barra única com as duas partes; o texto embaixo diz os números (a cor não fica sozinha) */}
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        <span className="h-full rounded-l-full bg-chart-1" style={{ width: `${brl}%` }} />
        <span className="h-full rounded-r-full bg-chart-2" style={{ width: `${eur}%` }} />
      </div>
      <dl className="mt-3 space-y-2 text-body">
        <div className="flex items-center justify-between gap-3">
          <dt className="flex items-center gap-2">
            <span aria-hidden className="size-2.5 rounded-sm bg-chart-1" /> Em reais
          </dt>
          <dd className="font-semibold tabular-nums">
            {pct0.format(brl)}% <span className="font-normal text-text-muted">(<Money value={PATRIMONIO.brl} currency="BRL" />)</span>
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="flex items-center gap-2">
            <span aria-hidden className="size-2.5 rounded-sm bg-chart-2" /> Em euros
          </dt>
          <dd className="font-semibold tabular-nums">
            {pct0.format(eur)}% <span className="font-normal text-text-muted">(<Money value={PATRIMONIO.eur} currency="EUR" />)</span>
          </dd>
        </div>
      </dl>
      <p className="mt-3 text-caption text-text-muted">
        Fora dos investimentos: {CONTAS.map((c) => `${c.nome.toLowerCase()} ${formatMoney(c.valor, c.moeda)}`).join(', ')}.
      </p>
    </Card>
  )
}

function Vencimentos() {
  const data = (iso: string) => {
    const [y, m, d] = iso.split('-')
    return `${d}/${m}/${y}`
  }
  return (
    <Card title="Próximos vencimentos">
      <ul className="-my-2 divide-y divide-border">
        {VENCIMENTOS.map((v) => (
          <li key={v.nome} className="flex items-center gap-3 py-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-fill text-text-muted" aria-hidden>
              <IconCalendar className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-body font-semibold">{v.nome}</p>
              <p className="text-caption text-text-muted">vence em {data(v.data)}</p>
            </div>
            <Money value={v.valor} currency={v.moeda} className="text-body font-semibold" />
          </li>
        ))}
      </ul>
    </Card>
  )
}
