import { useState } from 'react'
import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { useApiMutation, useBancoAtivo, useEvolucaoPatrimonio, useInvestimentos, usePatrimonio, useRendimento } from '../api/hooks'
import type { EvolucaoPatrimonio, Investimento, Moeda, PatrimonioResumo, RendimentoPatrimonio } from '../api/types'
import { useScope } from '../app/scope'
import { useConnectAccount } from '../app/connect/ConnectAccount'
import { ChartLegend, ChartTable, ChartTooltip, useChartAxes } from '../components/charts'
import type { TooltipRow } from '../components/charts'
import { IconBank, IconCalendar, IconFile, IconPencil, IconPlus, IconTrash, IconTrendDown, IconTrendUp } from '../components/icons'
import { InvestimentoForm } from '../components/patrimonio/InvestimentoForm'
import { VoceTambemTem } from '../components/overview/VoceTambemTem'
import { ReservaForm } from '../components/patrimonio/ReservaForm'
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  ConfirmDialog,
  Dialog,
  EmptyState,
  IconButton,
  Money,
  PageHeader,
  Progress,
  QueryState,
  Skeleton,
} from '../components/ui'
import { useChartTheme } from '../lib/chartTheme'
import { descreverCotacao } from '../lib/fx'
import { formatDate, formatMoney } from '../lib/money'
import { monthName } from '../lib/month'
import { href } from '../lib/router'

const pct1 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })
const pct0 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })
/** "2026-12" → "dez/26" */
const mesCurto = (ym: string) => `${monthName(ym).slice(0, 3)}/${ym.slice(2, 4)}`
/** 12.34 → "+12,3%" */
const ganho = (v: number) => `${v >= 0 ? '+' : '−'}${pct1.format(Math.abs(v))}%`
const meses = (n: number) => `${pct1.format(n).replace(/,0$/, '')} ${n === 1 ? 'mês' : 'meses'}`

type Janela = { tipo: 'novo' } | { tipo: 'editar'; investimento: Investimento } | { tipo: 'reserva' } | null

/**
 * Patrimônio: contas (sem cartões, que são dívida) e investimentos, cada moeda separada.
 * Os números vêm prontos do servidor, com a soma em reais pela cotação do app (PTAX).
 */
export function PatrimonioPage() {
  const resumo = usePatrimonio()
  const investimentos = useInvestimentos()
  const [janela, setJanela] = useState<Janela>(null)
  const fechar = () => setJanela(null)
  const { display, aba } = useScope()
  // sem conversão, uma moeda por vez: a da aba do topo
  const daTela = (m: Moeda) => display !== null || m === (aba ?? 'BRL')
  const emReais = display !== null || (aba ?? 'BRL') === 'BRL'

  return (
    <div className="space-y-4">
      <PageHeader
        title="Patrimônio"
        subtitle="Tudo o que é seu, num lugar só."
        actions={
          <Button variant="primary" icon={IconPlus} onClick={() => setJanela({ tipo: 'novo' })}>
            Adicionar investimento
          </Button>
        }
      />
      <QueryState
        query={resumo}
        loading={<Carregando />}
        isEmpty={(r) => r.contas.length === 0 && r.porTipo.length === 0}
        empty={<Vazio onAdicionar={() => setJanela({ tipo: 'novo' })} />}
      >
        {(r) => (
          <div className="grid gap-4 lg:grid-cols-3 lg:items-start">
            <div className="lg:col-span-3">
              <Evolucao resumo={r} />
            </div>
            <div className={emReais ? 'lg:col-span-2' : 'lg:col-span-3'}>
              <PorTipo resumo={r} daTela={daTela} onAdicionar={() => setJanela({ tipo: 'novo' })} />
            </div>
            {emReais && <Reserva resumo={r} onEscolher={() => setJanela({ tipo: 'reserva' })} />}
            {emReais && (
              <div className="lg:col-span-2">
                <Rendimento />
              </div>
            )}
            <div className={`flex flex-col gap-4 ${emReais ? '' : 'lg:col-span-3'}`}>
              {display && <Exposicao resumo={r} />}
              <Vencimentos resumo={r} daTela={daTela} />
            </div>
            <div className="lg:col-span-3">
              <Lista
                investimentos={investimentos.data?.filter((i) => daTela(i.moeda))}
                onEditar={(i) => setJanela({ tipo: 'editar', investimento: i })}
              />
            </div>
          </div>
        )}
      </QueryState>

      <Dialog open={janela?.tipo === 'novo'} title="Adicionar investimento" onClose={fechar} size="lg">
        {janela?.tipo === 'novo' && <InvestimentoForm onDone={fechar} onCancel={fechar} />}
      </Dialog>
      <Dialog open={janela?.tipo === 'editar'} title="Editar investimento" onClose={fechar} size="lg">
        {janela?.tipo === 'editar' && <InvestimentoForm investimento={janela.investimento} onDone={fechar} onCancel={fechar} />}
      </Dialog>
      <Dialog
        open={janela?.tipo === 'reserva'}
        title="Reserva de emergência"
        description="Marque o que é dinheiro guardado para imprevistos."
        onClose={fechar}
      >
        {janela?.tipo === 'reserva' && resumo.data && (
          <ReservaForm resumo={resumo.data} investimentos={investimentos.data ?? []} onDone={fechar} onCancel={fechar} />
        )}
      </Dialog>
    </div>
  )
}

function Carregando() {
  return (
    <div className="grid gap-4 lg:grid-cols-3" aria-busy="true" aria-label="Carregando o patrimônio">
      <Card className="lg:col-span-3">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-3 h-10 w-56" />
        <Skeleton className="mt-6 h-48 w-full" />
      </Card>
      <Card className="lg:col-span-2">
        <Skeleton className="h-32 w-full" />
      </Card>
      <Card>
        <Skeleton className="h-32 w-full" />
      </Card>
    </div>
  )
}

function Vazio({ onAdicionar }: { onAdicionar: () => void }) {
  const connect = useConnectAccount()
  const bancoAtivo = useBancoAtivo()
  if (bancoAtivo === false) {
    // site público: investimentos à mão e as contas pelo extrato (OFX), sem botão de banco
    return (
      <Card>
        <EmptyState
          cena="cofrinho"
          title="Nada por aqui ainda"
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="primary" icon={IconPlus} onClick={onAdicionar}>
                Adicionar investimento
              </Button>
              <ButtonLink icon={IconFile} href={href('/config', { secao: 'importar' })}>
                Importar extrato (OFX)
              </ButtonLink>
            </div>
          }
        >
          Cadastre seus investimentos à mão. As contas entram pelo extrato do banco (OFX), pelo bot ou à mão.
        </EmptyState>
      </Card>
    )
  }
  return (
    <Card>
      <EmptyState
        cena="cofrinho"
        title="Nada por aqui ainda"
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="primary" icon={IconBank} onClick={() => connect.open()}>
              Conectar banco
            </Button>
            <Button icon={IconPlus} onClick={onAdicionar}>
              Adicionar investimento
            </Button>
          </div>
        }
      >
        Conecte seu banco para as contas e os investimentos chegarem sozinhos, ou cadastre à mão.
      </EmptyState>
    </Card>
  )
}

// ------------------------------------------------------------------ evolução

function Evolucao({ resumo: r }: { resumo: PatrimonioResumo }) {
  const evolucao = useEvolucaoPatrimonio()
  const { display, aba } = useScope()
  const moedaGrafico: Moeda = aba ?? r.porMoeda[0]?.moeda ?? 'BRL'
  const fonte = descreverCotacao(r.cotacoes.fonte, r.cotacoes.data)
  // "Tudo em": o total em reais passado para a moeda pedida, pela mesma cotação
  const taxa = display ? (display === 'BRL' ? 1 : r.cotacoes.reaisPor[display]) : undefined
  const outras = r.porMoeda.filter((m) => m.moeda !== display)

  return (
    <Card>
      <h2 className="text-title text-text-muted">Patrimônio</h2>
      {display && taxa ? (
        <>
          <div className="mt-1 flex flex-wrap items-end gap-x-4 gap-y-1">
            <p className="text-display tabular-nums lg:text-hero">
              <Money value={r.totalBrl / taxa} currency={display} />
            </p>
            {r.variacaoMes !== null && r.variacaoMes !== 0 && (
              <p className="pb-2 lg:pb-3">
                <Badge tone={r.variacaoMes > 0 ? 'positive' : 'negative'} icon={r.variacaoMes > 0 ? IconTrendUp : IconTrendDown}>
                  <Money value={r.variacaoMes / taxa} currency={display} sign="always" /> no mês
                </Badge>
              </p>
            )}
          </div>
          {outras.length > 0 && (
            <p className="mt-1 text-body text-text-muted">
              inclui{' '}
              {outras.map((m, i) => (
                <span key={m.moeda}>
                  {i > 0 && (i === outras.length - 1 ? ' e ' : ', ')}
                  <Money value={m.total} currency={m.moeda} className="font-semibold text-text" />
                </span>
              ))}
              , pela {fonte}
              {outras.some((m) => m.emBrl === null) && ' (moeda sem cotação agora fica de fora)'}
            </p>
          )}
        </>
      ) : (
        <DaAba resumo={r} moeda={moedaGrafico} />
      )}
      <QueryState query={evolucao} loading={<Skeleton className="mt-5 h-56 w-full" />}>
        {(e) => (
          <GraficoEvolucao
            evolucao={e}
            moeda={display ?? moedaGrafico}
            convertido={!!display}
            taxaHoje={taxa ?? undefined}
          />
        )}
      </QueryState>
    </Card>
  )
}

/** Sem conversão: só a moeda da aba, grande; as outras discretas embaixo. */
function DaAba({ resumo: r, moeda }: { resumo: PatrimonioResumo; moeda: Moeda }) {
  const m = r.porMoeda.find((x) => x.moeda === moeda)
  const outras = r.porMoeda.filter((x) => x.moeda !== moeda).map((x) => [x.moeda, x.total] as [Moeda, number])
  return (
    <>
      <div className="mt-1 flex flex-wrap items-end gap-x-4 gap-y-1">
        <p className="text-display tabular-nums lg:text-hero">
          <Money value={m?.total ?? 0} currency={moeda} />
        </p>
        {m && m.variacaoMes !== null && m.variacaoMes !== 0 && (
          <p className="pb-2 lg:pb-3">
            <Badge tone={m.variacaoMes > 0 ? 'positive' : 'negative'} icon={m.variacaoMes > 0 ? IconTrendUp : IconTrendDown}>
              <Money value={m.variacaoMes} currency={moeda} sign="always" /> no mês
            </Badge>
          </p>
        )}
      </div>
      <VoceTambemTem outras={outras} />
    </>
  )
}

const NOME_MOEDA: Record<Moeda, string> = { BRL: 'Em reais', EUR: 'Em euros', USD: 'Em dólares' }

function GraficoEvolucao({
  evolucao: e,
  moeda,
  convertido,
  taxaHoje,
}: {
  evolucao: EvolucaoPatrimonio
  moeda: Moeda
  /** true: tudo convertido para a moeda (pela PTAX de cada mês); false: só o que está nesta moeda */
  convertido: boolean
  taxaHoje: number | undefined
}) {
  const theme = useChartTheme()
  const axes = useChartAxes(theme, moeda)
  const pontos = e.meses.map((p) => {
    if (!convertido) {
      const contas = p.contas[moeda] ?? 0
      const investido = p.investido ? (p.investido[moeda] ?? 0) : null
      return { mes: p.mes, contas, investido, total: contas + (investido ?? 0) }
    }
    const t = moeda === 'BRL' ? 1 : (p.cotacoes[moeda] ?? taxaHoje ?? 1)
    return {
      mes: p.mes,
      contas: p.contasEmBrl / t,
      investido: p.investidoEmBrl === null ? null : p.investidoEmBrl / t,
      total: p.totalBrl / t,
    }
  })
  const temInvestido = pontos.some((p) => p.investido !== null)
  const titulo = convertido
    ? `Evolução nos últimos 12 meses, tudo em ${moeda} pela PTAX de cada mês`
    : `Evolução nos últimos 12 meses, só o que está em ${moeda}`
  return (
    <figure className="mt-5">
      <figcaption className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-caption text-text-muted">{titulo}</span>
        {temInvestido && (
          <ChartLegend
            items={[
              { key: 'c', label: 'Nas contas', swatch: 'serie-1' },
              { key: 'i', label: 'Investido', swatch: 'serie-2' },
            ]}
          />
        )}
      </figcaption>
      <div className="h-56">
        <ResponsiveContainer>
          <AreaChart data={pontos} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={theme.grid} vertical={false} />
            <XAxis dataKey="mes" tickFormatter={mesCurto} interval="preserveStartEnd" minTickGap={16} {...axes.x} />
            <YAxis {...axes.y} />
            <Tooltip
              cursor={{ stroke: theme.axis, strokeDasharray: '3 3' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const p = payload[0].payload as (typeof pontos)[number]
                const rows: TooltipRow[] = [{ key: 'c', label: 'Nas contas', value: p.contas, swatch: 'serie-1' }]
                if (p.investido !== null) rows.push({ key: 'i', label: 'Investido', value: p.investido, swatch: 'serie-2' })
                return <ChartTooltip title={mesCurto(p.mes)} currency={moeda} rows={rows} />
              }}
            />
            <Area
              dataKey="contas"
              stackId="p"
              stroke={theme.series[0]}
              strokeWidth={2}
              fill={theme.series[0]}
              fillOpacity={0.25}
              isAnimationActive={false}
            />
            {temInvestido && (
              <Area
                dataKey="investido"
                stackId="p"
                stroke={theme.series[1]}
                strokeWidth={2}
                fill={theme.series[1]}
                fillOpacity={0.25}
                isAnimationActive={false}
              />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {temInvestido && e.investimentosDesde && (
        <p className="mt-2 text-caption text-text-muted">
          Os investimentos entram no gráfico a partir de {mesCurto(e.investimentosDesde)}, quando o Cofrinho começou a
          acompanhar. As contas vêm desde o primeiro lançamento.
        </p>
      )}
      <ChartTable
        caption="Patrimônio no fim de cada mês"
        columns={[
          { key: 'mes', label: 'Mês' },
          { key: 'c', label: 'Nas contas', numeric: true },
          { key: 'i', label: 'Investido', numeric: true },
          { key: 't', label: 'Total', numeric: true },
        ]}
        rows={pontos.map((p) => ({
          key: p.mes,
          cells: {
            mes: mesCurto(p.mes),
            c: <Money value={p.contas} currency={moeda} />,
            i: p.investido === null ? 'sem registro' : <Money value={p.investido} currency={moeda} />,
            t: <Money value={p.total} currency={moeda} />,
          },
        }))}
        total={
          pontos.length
            ? {
                mes: `Último (${mesCurto(pontos.at(-1)!.mes)})`,
                c: <Money value={pontos.at(-1)!.contas} currency={moeda} />,
                i: pontos.at(-1)!.investido === null ? 'sem registro' : <Money value={pontos.at(-1)!.investido!} currency={moeda} />,
                t: <Money value={pontos.at(-1)!.total} currency={moeda} />,
              }
            : undefined
        }
      />
    </figure>
  )
}

// ------------------------------------------------------------------- reserva

function Reserva({ resumo: r, onEscolher }: { resumo: PatrimonioResumo; onEscolher: () => void }) {
  const res = r.reserva
  const acao = (
    <Button size="sm" onClick={onEscolher}>
      {res.itens === 0 ? 'Escolher' : 'Ajustar'}
    </Button>
  )
  if (res.itens === 0) {
    return (
      <Card title="Reserva de emergência" action={acao}>
        <p className="text-body text-text-muted">
          Marque quais contas e investimentos são sua reserva para saber quantos meses de gastos ela cobre.
        </p>
      </Card>
    )
  }
  if (res.meses === null || res.gastoMensal === null) {
    return (
      <Card title="Reserva de emergência" action={acao}>
        <p className="text-h1 tabular-nums">
          <Money value={res.valorBrl} currency="BRL" />
        </p>
        <p className="mt-1 text-body text-text-muted">
          Para dizer quantos meses ela cobre, falta um mês completo de gastos registrados.
        </p>
      </Card>
    )
  }
  const passou = res.meses >= res.metaMeses
  return (
    <Card title="Reserva de emergência" action={acao}>
      <p className="text-h1 tabular-nums">cobre {meses(res.meses)}</p>
      <p className="mt-1 text-body text-text-muted">
        <Money value={res.valorBrl} currency="BRL" /> guardados, para um gasto médio de{' '}
        <Money value={res.gastoMensal} currency="BRL" /> por mês
        {res.mesesDeGasto < 6 ? ` (média de ${meses(res.mesesDeGasto)})` : ''}.
      </p>
      <div className="mt-4 space-y-1.5">
        <Progress
          value={Math.min(100, (res.meses / res.metaMeses) * 100)}
          tone={passou ? 'positive' : 'brand'}
          label={`Reserva: ${meses(res.meses)} de ${meses(res.metaMeses)} da meta`}
        />
        <p className="text-caption text-text-muted">
          Meta: {meses(res.metaMeses)}. {passou ? 'Já chegou na meta.' : `Faltam ${meses(Math.round((res.metaMeses - res.meses) * 10) / 10)}.`}
        </p>
      </div>
    </Card>
  )
}

// ------------------------------------------------------------------ por tipo

function PorTipo({
  resumo: r,
  daTela,
  onAdicionar,
}: {
  resumo: PatrimonioResumo
  daTela: (m: Moeda) => boolean
  onAdicionar: () => void
}) {
  const itens = r.porTipo.filter((i) => daTela(i.moeda))
  const moedaUnica = itens.every((i) => i.moeda === itens[0]?.moeda) ? itens[0]?.moeda : undefined
  if (itens.length === 0) {
    return (
      <Card title="Investimentos por tipo">
        <p className="text-body text-text-muted">
          {r.porTipo.length === 0 ? 'Nenhum investimento ainda.' : 'Nenhum investimento nesta moeda.'}
        </p>
        <Button className="mt-3" size="sm" icon={IconPlus} onClick={onAdicionar}>
          Adicionar investimento
        </Button>
      </Card>
    )
  }
  // numa moeda só, soma direto; com moedas misturadas (convertendo), em reais pela PTAX
  const emBrl = (i: (typeof itens)[number]) => (moedaUnica ? i.valor : (i.emBrl ?? 0))
  const total = itens.reduce((s, i) => s + emBrl(i), 0)
  const maior = Math.max(...itens.map(emBrl), 1)
  const subtitulo = moedaUnica ? (
    <>Somam {formatMoney(total, moedaUnica)}</>
  ) : (
    <>Somam {formatMoney(total, 'BRL')}, com as outras moedas em reais pela PTAX</>
  )
  return (
    <Card title="Investimentos por tipo" subtitle={subtitulo}>
      <ul className="space-y-4">
        {itens.map((i) => {
          const parte = total > 0 ? (emBrl(i) / total) * 100 : 0
          return (
            <li key={`${i.tipo}-${i.moeda}`}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3">
                <span className="text-body font-semibold">
                  {i.rotulo}
                  {!moedaUnica && i.moeda !== 'BRL' && <span className="ml-1.5 font-normal text-text-muted">{i.moeda === 'EUR' ? 'em euro' : 'em dólar'}</span>}
                </span>
                <span className="text-right text-body font-semibold tabular-nums">
                  <Money value={i.valor} currency={i.moeda} />
                  <span className="ml-2 text-caption font-normal text-text-muted">{pct0.format(parte)}%</span>
                </span>
              </div>
              <Progress value={(emBrl(i) / maior) * 100} label={`${i.rotulo}: ${pct0.format(parte)}% dos investimentos`} />
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

// ---------------------------------------------------------------- rendimento

function Rendimento() {
  const rendimento = useRendimento()
  return (
    <Card
      title="Rendimento × CDI e IPCA"
      subtitle="Quanto cada investimento em reais rendeu desde a aplicação, contra o CDI e o IPCA do mesmo período"
    >
      <QueryState query={rendimento} loading={<Skeleton className="h-40 w-full" />}>
        {(r) => <RendimentoConteudo r={r} />}
      </QueryState>
    </Card>
  )
}

function RendimentoConteudo({ r }: { r: RendimentoPatrimonio }) {
  const faltam = r.semDados > 0 && (
    <p className="text-caption text-text-muted">
      {r.semDados === 1 ? '1 investimento em reais ficou de fora' : `${r.semDados} investimentos em reais ficaram de fora`}{' '}
      por não ter valor aplicado e data. Edite para incluir.
    </p>
  )
  return (
    <div className="space-y-4">
      {r.carteira === null || r.cdi === null || r.ipca === null ? (
        <p className="text-body text-text-muted">
          Para comparar, informe o valor aplicado e a data da aplicação nos investimentos em reais.
        </p>
      ) : (
        <>
          <p className="text-body text-text-muted">
            Seus investimentos renderam <strong className="text-text">{ganho(r.carteira)}</strong>. No mesmo período, o CDI deu{' '}
            <strong className="text-text">{ganho(r.cdi)}</strong> e o IPCA <strong className="text-text">{ganho(r.ipca)}</strong>
            {r.ipcaAte ? ` (IPCA até ${mesCurto(r.ipcaAte)})` : ''}.
          </p>
          {r.seFosseCdi !== null && (
            <p className="text-caption text-text-muted">
              Você aplicou <Money value={r.aplicado} currency="BRL" /> e hoje tem <Money value={r.valor} currency="BRL" />. Se tudo
              tivesse rendido 100% do CDI, seriam <Money value={r.seFosseCdi} currency="BRL" />.
            </p>
          )}
          <ul className="divide-y divide-border">
            {r.itens.map((i) => {
              const acima = i.rendeu >= i.cdi
              return (
                <li key={i.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                  <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
                    <p className="truncate text-body font-semibold">{i.nome}</p>
                    <p className="text-caption text-text-muted">
                      desde {formatDate(i.desde)} · CDI {ganho(i.cdi)} · IPCA {ganho(i.ipca)}
                    </p>
                  </div>
                  <span className="text-body font-semibold tabular-nums">{ganho(i.rendeu)}</span>
                  <Badge tone={acima ? 'positive' : 'neutral'}>{acima ? 'acima do CDI' : 'abaixo do CDI'}</Badge>
                </li>
              )
            })}
          </ul>
        </>
      )}
      {faltam}
      {r.emOutraMoeda > 0 && (
        <p className="text-caption text-text-muted">
          Investimentos em euro ou dólar não entram nesta comparação, porque CDI e IPCA medem o real.
        </p>
      )}
      <Indices r={r} />
    </div>
  )
}

function Indices({ r }: { r: RendimentoPatrimonio }) {
  const theme = useChartTheme()
  const axes = useChartAxes(theme, 'BRL')
  const pontos = r.indices
  if (pontos.length === 0) return null
  return (
    <figure>
      <figcaption className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-caption text-text-muted">CDI e IPCA acumulados nos últimos 12 meses</span>
        <ChartLegend
          items={[
            { key: 'c', label: 'CDI', swatch: 'brand' },
            { key: 'i', label: 'IPCA', swatch: 'comparison' },
          ]}
        />
      </figcaption>
      <div className="h-44">
        <ResponsiveContainer>
          <LineChart data={pontos} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={theme.grid} vertical={false} />
            <XAxis dataKey="mes" tickFormatter={mesCurto} interval="preserveStartEnd" minTickGap={16} {...axes.x} />
            {/* percentual não é dinheiro: continua visível com "esconder valores" */}
            <YAxis
              tick={axes.x.tick}
              tickLine={false}
              axisLine={false}
              width={48}
              tickFormatter={(v: number) => `${pct0.format(v)}%`}
            />
            <Tooltip
              cursor={{ stroke: theme.axis, strokeDasharray: '3 3' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const p = payload[0].payload as (typeof pontos)[number]
                return (
                  <div className="rounded-control border border-border bg-surface-overlay px-3 py-2.5 text-caption shadow-overlay">
                    <p className="mb-1 font-semibold">{mesCurto(p.mes)}</p>
                    <p>CDI: {ganho(p.cdi)}</p>
                    <p>IPCA: {p.ipca === null ? 'ainda não saiu' : ganho(p.ipca)}</p>
                  </div>
                )
              }}
            />
            <Line dataKey="ipca" stroke={theme.comparison} strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
            <Line
              dataKey="cdi"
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
        caption="CDI e IPCA acumulados por mês"
        columns={[
          { key: 'mes', label: 'Mês' },
          { key: 'c', label: 'CDI', numeric: true },
          { key: 'i', label: 'IPCA', numeric: true },
        ]}
        rows={pontos.map((p) => ({
          key: p.mes,
          cells: { mes: mesCurto(p.mes), c: ganho(p.cdi), i: p.ipca === null ? 'ainda não saiu' : ganho(p.ipca) },
        }))}
        total={(() => {
          const ultimoIpca = [...pontos].reverse().find((p) => p.ipca !== null)
          const u = pontos.at(-1)
          return u ? { mes: 'Acumulado', c: ganho(u.cdi), i: ultimoIpca ? ganho(ultimoIpca.ipca!) : 'ainda não saiu' } : undefined
        })()}
      />
    </figure>
  )
}

// ----------------------------------------------------------------- exposição

const COR_MOEDA: Record<Moeda, string> = { BRL: 'bg-chart-1', EUR: 'bg-chart-2', USD: 'bg-chart-3' }

/** Quanto do patrimônio está em cada moeda (a proporção usa a cotação do app; os valores ficam na moeda de cada um). */
function Exposicao({ resumo: r }: { resumo: PatrimonioResumo }) {
  const comCotacao = r.porMoeda.filter((m) => m.emBrl !== null)
  const soma = comCotacao.reduce((s, m) => s + Math.max(0, m.emBrl ?? 0), 0)
  if (r.porMoeda.length <= 1 || soma <= 0) {
    return (
      <Card title="Por moeda">
        <p className="text-body text-text-muted">
          {r.porMoeda.length <= 1 ? `Tudo em ${r.porMoeda[0]?.moeda ?? 'BRL'}.` : 'Sem cotação agora. Tente de novo mais tarde.'}
        </p>
      </Card>
    )
  }
  const partes = comCotacao.map((m) => ({ ...m, pct: (Math.max(0, m.emBrl ?? 0) / soma) * 100 }))
  return (
    <Card title="Por moeda">
      {/* barra única com as partes; o texto embaixo diz os números (a cor não fica sozinha) */}
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {partes.map((m) => m.pct > 0 && <span key={m.moeda} className={`h-full first:rounded-l-full last:rounded-r-full ${COR_MOEDA[m.moeda]}`} style={{ width: `${m.pct}%` }} />)}
      </div>
      <dl className="mt-3 space-y-2 text-body">
        {r.porMoeda.map((m) => {
          const parte = partes.find((x) => x.moeda === m.moeda)
          return (
            <div key={m.moeda} className="flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2">
                <span aria-hidden className={`size-2.5 rounded-sm ${COR_MOEDA[m.moeda]}`} /> {NOME_MOEDA[m.moeda]}
              </dt>
              <dd className="font-semibold tabular-nums">
                {parte ? `${pct0.format(parte.pct)}% ` : 'sem cotação '}
                <span className="font-normal text-text-muted">
                  (<Money value={m.total} currency={m.moeda} />)
                </span>
              </dd>
            </div>
          )
        })}
      </dl>
      <p className="mt-3 text-caption text-text-muted">
        {r.porMoeda.map((m) => formatMoney(m.contas, m.moeda)).join(' · ')} nas contas e{' '}
        {r.porMoeda.map((m) => formatMoney(m.investido, m.moeda)).join(' · ')} investidos. Proporção pela{' '}
        {descreverCotacao(r.cotacoes.fonte, r.cotacoes.data)}.
      </p>
    </Card>
  )
}

// --------------------------------------------------------------- vencimentos

function Vencimentos({ resumo: r, daTela }: { resumo: PatrimonioResumo; daTela: (m: Moeda) => boolean }) {
  const proximos = r.vencimentos.filter((v) => daTela(v.moeda)).slice(0, 5)
  return (
    <Card title="Próximos vencimentos">
      {proximos.length === 0 ? (
        <p className="text-body text-text-muted">Nenhum investimento com vencimento marcado.</p>
      ) : (
        <ul className="-my-2 divide-y divide-border">
          {proximos.map((v) => (
            <li key={v.id} className="flex items-center gap-3 py-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-fill text-text-muted" aria-hidden>
                <IconCalendar className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-body font-semibold">{v.nome}</p>
                <p className="text-caption text-text-muted">
                  vence {v.dias === 0 ? 'hoje' : v.dias === 1 ? 'amanhã' : `em ${formatDate(v.data)}`}
                </p>
              </div>
              <Money value={v.valor} currency={v.moeda} className="text-body font-semibold" />
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-caption text-text-muted">O bot avisa 30 dias, 7 dias e 1 dia antes.</p>
    </Card>
  )
}

// --------------------------------------------------------------------- lista

function Lista({ investimentos, onEditar }: { investimentos: Investimento[] | undefined; onEditar: (i: Investimento) => void }) {
  const [apagar, setApagar] = useState<Investimento | null>(null)
  const excluir = useApiMutation<{ id: number }>('DELETE', (b) => `/investimentos/${b.id}`, {
    salvo: () => (apagar ? `${apagar.nome} excluído.` : ''),
  })
  if (!investimentos || investimentos.length === 0) return null
  return (
    <Card title="Seus investimentos" subtitle="Os que vêm do banco se atualizam sozinhos a cada sincronização">
      <ul className="-my-2 divide-y divide-border">
        {investimentos.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
            <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
              <p className="truncate text-body font-semibold">{i.nome}</p>
              <p className="text-caption text-text-muted">
                {i.tipoRotulo}
                {i.taxa ? ` · ${i.taxa}` : ''}
                {i.vencimento ? ` · vence em ${formatDate(i.vencimento)}` : ''}
                {i.reserva ? ' · reserva' : ''}
              </p>
            </div>
            {i.origem === 'PLUGGY' ? <Badge icon={IconBank}>{i.banco ?? 'banco'}</Badge> : <Badge>manual</Badge>}
            <Money value={i.valor} currency={i.moeda} className="ml-auto text-right text-body font-semibold sm:ml-0 sm:w-32" />
            {i.origem === 'MANUAL' ? (
              <span className="flex">
                <IconButton icon={IconPencil} label={`Editar ${i.nome}`} onClick={() => onEditar(i)} />
                <IconButton icon={IconTrash} label={`Excluir ${i.nome}`} variant="danger-quiet" onClick={() => setApagar(i)} />
              </span>
            ) : (
              <span className="w-22" aria-hidden />
            )}
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={apagar !== null}
        title="Excluir investimento?"
        confirmLabel="Excluir"
        pending={excluir.isPending}
        error={excluir.error}
        onClose={() => setApagar(null)}
        onConfirm={() => apagar && excluir.mutate({ id: apagar.id }, { onSuccess: () => setApagar(null) })}
      >
        {apagar?.nome} sai do patrimônio. Os meses que já passaram continuam no gráfico.
      </ConfirmDialog>
    </Card>
  )
}
