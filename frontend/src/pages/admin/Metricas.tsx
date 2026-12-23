import { useState } from 'react'
import type { ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { useAdminMetricas } from '../../api/hooks'
import type { PainelAdmin, PeriodoAdmin, PontoAdmin } from '../../api/types'
import { ChartLegend, ChartTable, SwatchMark } from '../../components/charts'
import type { Swatch } from '../../components/charts'
import { Card, ErrorState, Faixa, Progress, Segmented, Skeleton, Stat } from '../../components/ui'
import { useChartTheme } from '../../lib/chartTheme'
import type { ChartTheme } from '../../lib/chartTheme'
import { dia, diaCurto } from './quando'

const PERIODOS: { value: PeriodoAdmin; label: string; title: string }[] = [
  { value: '7D', label: '7D', title: 'Últimos 7 dias' },
  { value: '1M', label: '1M', title: 'Últimos 30 dias' },
  { value: '3M', label: '3M', title: 'Últimos 3 meses' },
  { value: '1A', label: '1A', title: 'Último ano' },
]

const fmt = (n: number) => n.toLocaleString('pt-BR')
const pct = (parte: number, todo: number) => (todo > 0 ? `${Math.round((parte / todo) * 100)}%` : 'sem base')

/** Painel do Admin: só contagens, nenhum valor de ninguém. */
export function Metricas() {
  const [periodo, setPeriodo] = useState<PeriodoAdmin>('1M')
  const painel = useAdminMetricas(periodo)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-body text-text-muted">
          Só números somados. Ninguém aqui vê saldo, lançamento ou conta de outra pessoa.
        </p>
        <Segmented label="Período dos gráficos" value={periodo} options={PERIODOS} onChange={setPeriodo} />
      </div>
      {painel.isPending ? (
        <Skeleton className="block h-96 w-full rounded-card" />
      ) : painel.error ? (
        <ErrorState error={painel.error} />
      ) : (
        <Conteudo p={painel.data} />
      )}
    </div>
  )
}

function Conteudo({ p }: { p: PainelAdmin }) {
  const n = p.numeros
  const porSemana = p.periodo === '3M' || p.periodo === '1A'
  const serie = porSemana ? p.porSemana : p.porDia
  const unidade = porSemana ? 'semana' : 'dia'
  const usoEmails = p.emails.limite > 0 ? Math.min(100, (p.emails.hoje / p.emails.limite) * 100) : 0

  return (
    <>
      <Faixa colunas={5} label="Resumo de usuários">
        <Stat className="col-span-2 lg:col-span-1" label="Usuários" value={fmt(n.usuarios)} />
        <Stat label="Novos em 7 dias" value={fmt(n.novos7)} />
        <Stat label="Ativos hoje" value={fmt(n.ativosHoje)} />
        <Stat label="Ativos em 7 dias" value={fmt(n.ativos7)} />
        <Stat label="Ativos em 30 dias" value={fmt(n.ativos30)} />
      </Faixa>

      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <Cadastros serie={serie} unidade={unidade} />
        <Ativos porDia={p.porDia} porSemana={p.porSemana} />
        <Logins serie={serie} unidade={unidade} />
        <Card title="E-mails enviados hoje" subtitle="Códigos de confirmação e de senha. O plano grátis do Brevo manda até 300 por dia.">
          <p className="text-display font-semibold tabular-nums">
            {fmt(p.emails.hoje)} <span className="text-title font-normal text-text-muted">de {fmt(p.emails.limite)}</span>
          </p>
          <div className="mt-3">
            <Progress value={usoEmails} label={`${fmt(p.emails.hoje)} de ${fmt(p.emails.limite)} e-mails hoje`} />
          </div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <Funil funil={p.funil} />
        <Retencao retencao={p.retencao} />
      </div>
    </>
  )
}

// ------------------------------------------------------------------ peças dos gráficos

function eixos(theme: ChartTheme) {
  const tick = { fill: theme.axis, fontSize: 11, fontFamily: theme.font }
  return {
    x: { tick, tickLine: false, axisLine: { stroke: theme.grid }, minTickGap: 16 },
    y: { tick, tickLine: false, axisLine: false, width: 32, allowDecimals: false },
  } as const
}

function Dica({ titulo, linhas }: { titulo: string; linhas: { key: string; label: string; valor: number; swatch: Swatch }[] }) {
  return (
    <div className="min-w-40 rounded-control border border-border bg-surface-overlay px-3 py-2.5 text-caption text-text shadow-overlay">
      <p className="mb-1.5 font-semibold">{titulo}</p>
      <dl className="space-y-1">
        {linhas.map((l) => (
          <div key={l.key} className="flex items-center justify-between gap-4">
            <dt className="flex items-center gap-1.5 text-text-muted">
              <SwatchMark kind={l.swatch} />
              {l.label}
            </dt>
            <dd className="font-semibold tabular-nums">{fmt(l.valor)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

const rotulo = (unidade: string, inicio: string) => (unidade === 'semana' ? `Semana de ${diaCurto(inicio)}` : dia(inicio))

function Grafico({ resumo, legenda, children }: { resumo: string; legenda?: ReactNode; children: ReactNode }) {
  return (
    <figure>
      <figcaption className="sr-only">{resumo}</figcaption>
      {legenda && <div className="mb-3">{legenda}</div>}
      <div className="h-56">
        <ResponsiveContainer>{children}</ResponsiveContainer>
      </div>
    </figure>
  )
}

function Cadastros({ serie, unidade }: { serie: PontoAdmin[]; unidade: string }) {
  const theme = useChartTheme()
  const ax = eixos(theme)
  const email = serie.reduce((t, p) => t + p.cadastrosEmail, 0)
  const google = serie.reduce((t, p) => t + p.cadastrosGoogle, 0)
  return (
    <Card title="Cadastros" subtitle={`Por ${unidade}, separados pelo jeito de entrar.`}>
      <Grafico
        resumo={`${fmt(email + google)} cadastros no período, ${fmt(email)} com e-mail e ${fmt(google)} com Google.`}
        legenda={
          <ChartLegend
            items={[
              { key: 'e', label: 'E-mail', swatch: 'serie-1' },
              { key: 'g', label: 'Google', swatch: 'serie-2' },
            ]}
          />
        }
      >
        <BarChart data={serie} barCategoryGap="20%" margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={theme.grid} vertical={false} />
          <XAxis dataKey="inicio" tickFormatter={diaCurto} {...ax.x} />
          <YAxis {...ax.y} />
          <Tooltip
            cursor={{ fill: theme.grid, opacity: 0.5 }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const p = payload[0].payload as PontoAdmin
              return (
                <Dica
                  titulo={rotulo(unidade, p.inicio)}
                  linhas={[
                    { key: 'e', label: 'E-mail', valor: p.cadastrosEmail, swatch: 'serie-1' },
                    { key: 'g', label: 'Google', valor: p.cadastrosGoogle, swatch: 'serie-2' },
                  ]}
                />
              )
            }}
          />
          <Bar dataKey="cadastrosEmail" stackId="c" fill={theme.series[0]} stroke={theme.surface} strokeWidth={1} isAnimationActive={false} />
          <Bar
            dataKey="cadastrosGoogle"
            stackId="c"
            fill={theme.series[1]}
            stroke={theme.surface}
            strokeWidth={1}
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </Grafico>
      <ChartTable
        caption={`Cadastros por ${unidade}`}
        columns={[
          { key: 'quando', label: unidade === 'semana' ? 'Semana' : 'Dia' },
          { key: 'e', label: 'E-mail', numeric: true },
          { key: 'g', label: 'Google', numeric: true },
        ]}
        rows={serie
          .filter((p) => p.cadastros > 0)
          .map((p) => ({ key: p.inicio, cells: { quando: rotulo(unidade, p.inicio), e: fmt(p.cadastrosEmail), g: fmt(p.cadastrosGoogle) } }))}
        total={{ e: fmt(email), g: fmt(google) }}
      />
    </Card>
  )
}

function Ativos({ porDia, porSemana }: { porDia: PontoAdmin[]; porSemana: PontoAdmin[] }) {
  const theme = useChartTheme()
  const ax = eixos(theme)
  const [modo, setModo] = useState<'dia' | 'semana'>('dia')
  const serie = modo === 'dia' ? porDia : porSemana
  const pico = serie.reduce((a, b) => (b.ativos > a.ativos ? b : a), serie[0])
  return (
    <Card title="Usuários ativos" subtitle="Quem usou o app pelo menos uma vez no dia (ou na semana).">
      <div className="mb-3">
        <Segmented
          label="Contar ativos por"
          value={modo}
          options={[
            { value: 'dia', label: 'Por dia' },
            { value: 'semana', label: 'Por semana' },
          ]}
          onChange={setModo}
        />
      </div>
      <Grafico resumo={pico ? `Pico de ${fmt(pico.ativos)} ativos em ${rotulo(modo, pico.inicio)}.` : 'Sem dados.'}>
        <LineChart data={serie} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={theme.grid} vertical={false} />
          <XAxis dataKey="inicio" tickFormatter={diaCurto} {...ax.x} />
          <YAxis {...ax.y} />
          <Tooltip
            cursor={{ stroke: theme.axis, strokeDasharray: '3 3' }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const p = payload[0].payload as PontoAdmin
              return <Dica titulo={rotulo(modo, p.inicio)} linhas={[{ key: 'a', label: 'Ativos', valor: p.ativos, swatch: 'brand' }]} />
            }}
          />
          <Line
            dataKey="ativos"
            stroke={theme.brand}
            strokeWidth={2}
            dot={serie.length <= 14 ? { r: 3, fill: theme.brand, stroke: theme.surface, strokeWidth: 2 } : false}
            activeDot={{ r: 5, fill: theme.brand, stroke: theme.surface, strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      </Grafico>
      <ChartTable
        caption={`Usuários ativos por ${modo}`}
        columns={[
          { key: 'quando', label: modo === 'semana' ? 'Semana' : 'Dia' },
          { key: 'a', label: 'Ativos', numeric: true },
        ]}
        rows={serie.filter((p) => p.ativos > 0).map((p) => ({ key: p.inicio, cells: { quando: rotulo(modo, p.inicio), a: fmt(p.ativos) } }))}
      />
    </Card>
  )
}

function Logins({ serie, unidade }: { serie: PontoAdmin[]; unidade: string }) {
  const theme = useChartTheme()
  const ax = eixos(theme)
  const total = serie.reduce((t, p) => t + p.logins, 0)
  return (
    <Card title="Logins" subtitle={`Quantas vezes alguém entrou, por ${unidade}.`}>
      <Grafico resumo={`${fmt(total)} logins no período.`}>
        <BarChart data={serie} barCategoryGap="20%" margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={theme.grid} vertical={false} />
          <XAxis dataKey="inicio" tickFormatter={diaCurto} {...ax.x} />
          <YAxis {...ax.y} />
          <Tooltip
            cursor={{ fill: theme.grid, opacity: 0.5 }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const p = payload[0].payload as PontoAdmin
              return <Dica titulo={rotulo(unidade, p.inicio)} linhas={[{ key: 'l', label: 'Logins', valor: p.logins, swatch: 'brand-bar' }]} />
            }}
          />
          <Bar dataKey="logins" fill={theme.brand} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </Grafico>
      <ChartTable
        caption={`Logins por ${unidade}`}
        columns={[
          { key: 'quando', label: unidade === 'semana' ? 'Semana' : 'Dia' },
          { key: 'l', label: 'Logins', numeric: true },
        ]}
        rows={serie.filter((p) => p.logins > 0).map((p) => ({ key: p.inicio, cells: { quando: rotulo(unidade, p.inicio), l: fmt(p.logins) } }))}
        total={{ l: fmt(total) }}
      />
    </Card>
  )
}

/** Barras horizontais em HTML: cada etapa mostra quantas pessoas chegaram e a % de quem se cadastrou. */
function Funil({ funil }: { funil: PainelAdmin['funil'] }) {
  const base = funil[0]?.pessoas ?? 0
  const principais = funil.filter((e) => !['PRIMEIRO_OFX', 'BANCO_CONECTADO', 'BOT_VINCULADO'].includes(e.chave))
  const detalhes = funil.filter((e) => ['PRIMEIRO_OFX', 'BANCO_CONECTADO', 'BOT_VINCULADO'].includes(e.chave))
  const linha = (e: PainelAdmin['funil'][number], recuo = false) => (
    <li key={e.chave} className={recuo ? 'pl-4' : ''}>
      <div className="flex items-baseline justify-between gap-3 text-body">
        <span className={recuo ? 'text-text-muted' : ''}>{e.nome}</span>
        <span className="shrink-0 tabular-nums">
          <span className="font-semibold">{fmt(e.pessoas)}</span>{' '}
          <span className="text-caption text-text-muted">{pct(e.pessoas, base)}</span>
        </span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-fill">
        <div
          className={`h-full rounded-full ${recuo ? 'bg-chart-2' : 'bg-chart-brand'}`}
          // largura proporcional ao número: valor dinâmico de verdade
          style={{ width: `${base > 0 && e.pessoas > 0 ? Math.max(2, (e.pessoas / base) * 100) : 0}%` }}
        />
      </div>
    </li>
  )
  return (
    <Card title="Funil" subtitle="Quantas pessoas chegaram a cada passo desde o começo. A % é sobre quem se cadastrou.">
      <ol className="space-y-3">
        {principais.map((e) => linha(e))}
        {detalhes.map((e) => linha(e, true))}
      </ol>
    </Card>
  )
}

/** Tabela: é o jeito mais honesto de mostrar coortes pequenas. */
function Retencao({ retencao }: { retencao: PainelAdmin['retencao'] }) {
  const linhas = retencao.filter((c) => c.cadastros > 0).reverse()
  const celula = (voltaram: number, elegiveis: number) =>
    elegiveis === 0 ? <span className="text-text-subtle">cedo</span> : `${pct(voltaram, elegiveis)} (${fmt(voltaram)} de ${fmt(elegiveis)})`
  return (
    <Card
      title="Retenção"
      subtitle="De quem se cadastrou em cada semana, quantos voltaram depois de 7 e de 30 dias. Cedo quer dizer que ainda não deu o tempo."
    >
      {linhas.length === 0 ? (
        <p className="text-body text-text-muted">Ninguém se cadastrou nas últimas 12 semanas.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-body tabular-nums">
            <caption className="sr-only">Retenção por semana de cadastro</caption>
            <thead>
              <tr className="border-b border-border text-left text-caption text-text-muted">
                <th scope="col" className="py-2 pr-3 font-semibold">Semana</th>
                <th scope="col" className="py-2 pr-3 text-right font-semibold">Cadastros</th>
                <th scope="col" className="py-2 pr-3 text-right font-semibold">Depois de 7 dias</th>
                <th scope="col" className="py-2 text-right font-semibold">Depois de 30 dias</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {linhas.map((c) => (
                <tr key={c.semana}>
                  <th scope="row" className="py-2 pr-3 text-left font-normal">{diaCurto(c.semana)}</th>
                  <td className="py-2 pr-3 text-right">{fmt(c.cadastros)}</td>
                  <td className="py-2 pr-3 text-right">{celula(c.voltaram7, c.elegiveis7)}</td>
                  <td className="py-2 text-right">{celula(c.voltaram30, c.elegiveis30)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
