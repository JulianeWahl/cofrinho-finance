import { useState } from 'react'
import { CategoryTile } from '../components/CategoryTile'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { useApiMutation, useCards, useInvoice, useInvoiceHistory } from '../api/hooks'
import type { Account, CardInfo, InvoiceSummary, Moeda } from '../api/types'
import { useScope } from '../app/scope'
import { FlipCard } from '../components/fancy/FlipCard'
import { AccountSelect, Dialog, DialogForm, Field, TextInput } from '../components/forms'
import { IconCalendar, IconCard, IconChevronLeft, IconChevronRight, IconPlus, IconWallet } from '../components/icons'
import { Badge, Button, Card, Faixa, Empty, EmptyState, IconButton, MenuCampo, Money as MoneyValue, PageHeader, Progress, QueryState, Segmented, Skeleton, Stat } from '../components/ui'
import { ChartTable, ChartTooltip, useChartAxes } from '../components/charts'
import { useChartTheme } from '../lib/chartTheme'
import { useMoney } from '../lib/fx'
import type { Money } from '../lib/fx'
import { formatDate, formatDayMonth, formatMoney, formatMonth, parseMoney } from '../lib/money'
import { monthLabel, todayIso } from '../lib/month'
import { replaceQuery, useRouteQuery } from '../lib/router'
import { NoAccounts, ScopeGate } from './common'
import { erroDoCampo } from '../api/client'
import { contagem, erroData, erroDia, erroValor, lerValor, LIMITES, limitesDeData, temErro } from '../lib/limites'

export function CardsPage() {
  const [novo, setNovo] = useState(false)
  return (
    <>
      <PageHeader
        title="Cartões"
        subtitle="Limite, fatura aberta e o que vence a seguir."
        actions={
          <Button variant="primary" icon={IconPlus} onClick={() => setNovo(true)}>
            Novo cartão
          </Button>
        }
      />
      <ScopeGate empty={<NoAccounts />}>
        <CardsContent onNovo={() => setNovo(true)} />
      </ScopeGate>
      <NewCardDialog open={novo} onClose={() => setNovo(false)} />
    </>
  )
}

function CardsContent({ onNovo }: { onNovo: () => void }) {
  const { contasDoEscopo, accounts, display, aba } = useScope()
  const cards = useCards()
  const q = useRouteQuery()

  if (cards.data === undefined) {
    return (
      <QueryState
        query={cards}
        loading={
          <div className="flex flex-col gap-4 lg:flex-row" aria-busy>
            <Skeleton className="h-80 w-full rounded-card lg:w-88" />
            <div className="grid flex-1 grid-cols-2 gap-3">
              {[0, 1, 2, 3].map((i) => (
                <Stat key={i} label="" value="" loading />
              ))}
            </div>
          </div>
        }
      >
        {() => null}
      </QueryState>
    )
  }

  // uma moeda por vez: os cartões da aba (convertendo, todos); com um cartão escolhido no topo, ele abre primeiro
  const doEscopo = display ? cards.data : cards.data.filter((c) => c.moeda === aba)
  const doTopo = contasDoEscopo.length === 1 ? doEscopo.find((c) => c.id === contasDoEscopo[0].id) : undefined

  if (doEscopo.length === 0 && cards.data.length > 0) {
    return (
      <Card>
        <p className="text-body text-text-muted">Nenhum cartão nesta moeda.</p>
        <Button className="mt-3" size="sm" icon={IconPlus} onClick={onNovo}>
          Novo cartão
        </Button>
      </Card>
    )
  }

  if (doEscopo.length === 0) {
    return (
      <Card>
        <EmptyState
          cena="cartao"
          title="Nenhum cartão ainda"
          action={
            <Button variant="primary" icon={IconPlus} onClick={onNovo}>
              Novo cartão
            </Button>
          }
        >
          Cadastre um cartão com o dia de fechamento e de vencimento e o cofrinho monta as faturas sozinho.
        </EmptyState>
      </Card>
    )
  }

  const pedido = Number(q.get('cartao'))
  const card = doEscopo.find((c) => c.id === pedido) ?? doTopo ?? doEscopo[0]
  const origens = accounts.filter((a) => a.tipo !== 'CARTAO' && a.moeda === card.moeda)

  return (
    <>
      {doEscopo.length > 1 && (
        <Segmented
          label="Cartão"
          value={String(card.id)}
          options={doEscopo.map((c) => ({ value: String(c.id), label: c.nome }))}
          onChange={(v) => replaceQuery({ cartao: v, fatura: undefined })}
        />
      )}
      <CartaoNaMoeda key={card.id} card={card} origens={origens} faturaPedida={q.get('fatura')} />
    </>
  )
}

/** A fatura e os gráficos de um cartão sempre na moeda dele: é nela que o banco cobra. */
function CartaoNaMoeda({
  card,
  origens,
  faturaPedida,
}: {
  card: CardInfo
  origens: Account[]
  faturaPedida: string | null
}) {
  const money = useMoney(card.moeda, null)
  return <CardOverview card={card} money={money} origens={origens} faturaPedida={faturaPedida} />
}

function CardOverview({
  card,
  money,
  origens,
  faturaPedida,
}: {
  card: CardInfo
  money: Money
  origens: Account[]
  faturaPedida: string | null
}) {
  const [pagar, setPagar] = useState(false)
  const historico = useInvoiceHistory(card.id, 3)
  const faturas = historico.data ?? []
  const mes = faturas.some((f) => f.mes === faturaPedida) ? faturaPedida! : card.faturaAtual.mes
  const fechada = card.faturaFechada
  const pct = card.percentualUsado
  const m = (v: number) => <MoneyValue value={money.value(v)} currency={money.currency} />

  return (
    <>
      <div className="flex flex-col gap-4 lg:flex-row">
        <CardVisual card={card} money={money} />
        <div className="min-w-0 flex-1">
          <Faixa colunas={2} label="Números do cartão" className="lg:h-full">
            <Stat
              icon={IconCard}
              label="Fatura aberta"
              value={m(card.faturaAtual.total)}
              hint={`fecha em ${formatDayMonth(card.faturaAtual.fechamento)} · ${card.faturaAtual.quantidade} compras`}
            />
            {fechada ? (
              <Stat
                icon={IconCalendar}
                label="Fatura fechada"
                value={m(fechada.total)}
                tone={fechada.diasAteVencer <= 3 ? 'warning' : 'default'}
                hint={venceEm(fechada)}
              />
            ) : (
              <Stat
                icon={IconCalendar}
                label="Próximo vencimento"
                value={formatDate(card.faturaAtual.vencimento)}
                hint={venceEm(card.faturaAtual)}
              />
            )}
            <Stat
              icon={IconWallet}
              label="Limite disponível"
              value={m(Math.max(0, card.disponivel))}
              tone={pct >= 80 ? 'negative' : 'default'}
              hint={<>de {m(card.limite)}</>}
            />
            <div className="flex min-w-0 flex-col justify-between gap-3 fundo-card p-4 sm:p-5">
              <p className="flex items-center gap-2 text-caption text-text-muted">
                <IconWallet className="size-4 shrink-0" />
                Em dívida hoje
              </p>
              <p className="truncate text-title tabular-nums">{m(Math.max(0, -card.saldoAtual))}</p>
              <Button variant="primary" onClick={() => setPagar(true)} disabled={origens.length === 0}>
                Pagar fatura
              </Button>
            </div>
          </Faixa>
        </div>
      </div>

      <Card
        title="Faturas mês a mês"
        subtitle="Toque numa barra para ver a fatura. As mais claras à direita são faturas futuras, só com as parcelas já programadas."
      >
        <QueryState query={historico} loading={<Skeleton className="h-64 w-full rounded-control" />}>
          {(fs) => <InvoiceChart faturas={fs} aberta={card.faturaAtual.mes} selecionada={mes} money={money} />}
        </QueryState>
      </Card>

      <InvoiceDetailCard card={card} mes={mes} faturas={faturas} money={money} />

      <PayInvoiceDialog open={pagar} onClose={() => setPagar(false)} card={card} origens={origens} money={money} />
    </>
  )
}

function venceEm(f: InvoiceSummary): string {
  if (f.diasAteVencer < 0) return `venceu em ${formatDate(f.vencimento)}`
  if (f.diasAteVencer === 0) return 'vence hoje'
  if (f.diasAteVencer === 1) return 'vence amanhã'
  return `vence em ${f.diasAteVencer} dias (${formatDayMonth(f.vencimento)})`
}

/** Cartão preto que vira (fatura na frente, limite no verso) + uso do limite. */
function CardVisual({ card, money }: { card: CardInfo; money: Money }) {
  const pct = card.percentualUsado
  return (
    <div className="flex flex-col items-center gap-5 rounded-card border border-border fundo-card p-5 shadow-raised sm:p-6 lg:w-88 lg:shrink-0">
      <FlipCard card={card} money={money} size={21} />
      <div className="w-full space-y-1.5">
        <div className="flex items-baseline justify-between gap-2 text-body">
          <span className="font-semibold">
            <MoneyValue value={money.value(card.usado)} currency={money.currency} /> usados
          </span>
          <span className="text-caption text-text-muted">{Math.round(pct)}% do limite</span>
        </div>
        <Progress
          value={pct}
          label="Limite usado"
          tone={pct >= 80 ? 'negative' : pct >= 50 ? 'warning' : 'positive'}
        />
        <p className="text-caption text-text-muted">
          Toque no cartão para ver o limite. Inclui parcelas que ainda vão vencer, como no app do banco.
        </p>
      </div>
    </div>
  )
}

function InvoiceChart({
  faturas,
  aberta,
  selecionada,
  money,
}: {
  faturas: InvoiceSummary[]
  aberta: string
  selecionada: string
  money: Money
}) {
  const theme = useChartTheme()
  const axes = useChartAxes(theme, money.currency)
  if (faturas.every((f) => f.total === 0)) return <Empty>Nenhuma compra neste cartão ainda.</Empty>
  const cur = money.currency
  const points = faturas.map((f) => ({ ...f, exib: money.value(f.total) }))
  const opacity = (f: InvoiceSummary) => (f.mes === selecionada ? 1 : f.mes > aberta ? 0.45 : 0.7)
  const estado = (f: InvoiceSummary) => (f.mes === aberta ? 'aberta' : f.mes > aberta ? 'futura' : 'passada')
  const maior = points.reduce((x, y) => (y.exib > x.exib ? y : x), points[0])
  const resumo =
    `Total de cada fatura, de ${monthLabel(points[0].mes)} a ${monthLabel(points[points.length - 1].mes)}. ` +
    `Maior fatura: ${monthLabel(maior.mes)}, ${formatMoney(maior.exib, cur)}. As futuras já têm as parcelas programadas.`

  return (
    <figure>
      <figcaption className="sr-only">{resumo}</figcaption>
      <div className="h-64">
        <ResponsiveContainer>
          <BarChart data={points} barCategoryGap="22%" margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={theme.grid} vertical={false} />
            <XAxis dataKey="mes" tickFormatter={formatMonth} interval="preserveStartEnd" minTickGap={8} {...axes.x} />
            <YAxis {...axes.y} />
            <Tooltip
              cursor={{ fill: theme.grid, opacity: 0.5 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const f = payload[0].payload as (typeof points)[number]
                const futura = f.mes > aberta
                return (
                  <ChartTooltip
                    title={`Fatura de ${monthLabel(f.mes)}${f.mes === aberta ? ' · aberta' : futura ? ' · futura' : ''}`}
                    currency={cur}
                    rows={[{ key: 't', label: 'Total', value: f.exib, swatch: 'brand-bar' }]}
                    note={`${f.quantidade} ${futura ? 'parcelas programadas' : 'lançamentos'} · vence ${formatDate(f.vencimento)}`}
                  />
                )
              }}
            />
            <Bar
              dataKey="exib"
              name="Total da fatura"
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
              cursor="pointer"
              onClick={(_, i) => replaceQuery({ fatura: points[i].mes })}
            >
              {points.map((p) => (
                <Cell
                  key={p.mes}
                  fill={theme.brand}
                  fillOpacity={opacity(p)}
                  stroke={p.mes === selecionada ? theme.text : 'none'}
                  strokeWidth={p.mes === selecionada ? 1.5 : 0}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartTable
        caption="Total de cada fatura do cartão"
        columns={[
          { key: 'mes', label: 'Fatura' },
          { key: 'estado', label: 'Situação' },
          { key: 'total', label: 'Total', numeric: true },
        ]}
        rows={points.map((p) => ({
          key: p.mes,
          cells: {
            mes: monthLabel(p.mes),
            estado: estado(p),
            total: <MoneyValue value={p.exib} currency={cur} />,
          },
        }))}
        total={{ total: <MoneyValue value={points.reduce((t, p) => t + p.exib, 0)} currency={cur} /> }}
      />
    </figure>
  )
}

const STATUS: Record<InvoiceSummary['status'], { label: string; tone: 'brand' | 'warning' | 'neutral' }> = {
  ABERTA: { label: 'Aberta', tone: 'brand' },
  FECHADA: { label: 'Fechada', tone: 'warning' },
  PASSADA: { label: 'Paga ou vencida', tone: 'neutral' },
}

function InvoiceDetailCard({
  card,
  mes,
  faturas,
  money,
}: {
  card: CardInfo
  mes: string
  faturas: InvoiceSummary[]
  money: Money
}) {
  const fatura = useInvoice(card.id, mes)
  const i = faturas.findIndex((f) => f.mes === mes)
  const prev = i > 0 ? faturas[i - 1].mes : undefined
  const next = i >= 0 && i < faturas.length - 1 ? faturas[i + 1].mes : undefined
  const futura = mes > card.faturaAtual.mes
  const f = fatura.data?.fatura

  return (
    <Card
      title={
        <span className="flex flex-wrap items-center gap-2">
          Fatura de {monthLabel(mes)}
          {f && <Badge tone={futura ? 'info' : STATUS[f.status].tone}>{futura ? 'Futura' : STATUS[f.status].label}</Badge>}
        </span>
      }
      subtitle={
        f
          ? `Compras de ${formatDate(f.inicio)} a ${formatDate(f.fim)} · fecha ${formatDayMonth(f.fechamento)} · vence ${formatDayMonth(f.vencimento)}`
          : undefined
      }
      action={
        <div className="flex items-center gap-1">
          <IconButton icon={IconChevronLeft} label="Fatura anterior" disabled={!prev} onClick={() => replaceQuery({ fatura: prev })} />
          <IconButton icon={IconChevronRight} label="Próxima fatura" disabled={!next} onClick={() => replaceQuery({ fatura: next })} />
        </div>
      }
    >
      <QueryState
        query={fatura}
        loading={
          <div className="space-y-3" aria-busy>
            {[0, 1, 2, 3].map((k) => (
              <Skeleton key={k} className="h-10 w-full rounded-control" />
            ))}
          </div>
        }
        isEmpty={(d) => d.transacoes.length === 0}
        empty={<Empty>Nenhum lançamento nesta fatura.</Empty>}
      >
        {(dados) => (
          <>
            <ul className="-mx-5 divide-y divide-border sm:-mx-6">
              {dados.transacoes.map((t) => (
                <li key={t.id} className="flex items-center gap-3 px-5 py-2.5 sm:px-6">
                  {/* na fatura, uma transferência que entra no cartão é o pagamento dela */}
                  {!t.transferId && t.categoryId !== null ? (
                    <CategoryTile icone={t.categoryIcone} size="sm" />
                  ) : (
                    <CategoryTile
                      size="sm"
                      especial={t.transferId ? 'pagamento-fatura' : t.tipo === 'RECEITA' ? 'entrada' : 'saida'}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body font-semibold">{t.descricao || t.categoryNome || 'Sem descrição'}</p>
                    <p className="flex flex-wrap items-center gap-x-2 text-caption text-text-muted">
                      {formatDate(t.data)}
                      {t.categoryNome && <span>· {t.categoryNome}</span>}
                      {t.parcelaNumero !== null && (
                        <Badge tone="info">
                          {t.parcelaNumero}/{t.totalParcelas}
                        </Badge>
                      )}
                    </p>
                  </div>
                  <span className="text-body font-semibold">
                    <MoneyValue
                      value={t.tipo === 'RECEITA' ? money.value(t.valor) : -money.value(t.valor)}
                      currency={money.currency}
                      sign="always"
                      tone
                    />
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-body">
              <span className="text-text-muted">Total da fatura</span>
              <span className="font-semibold">
                <MoneyValue value={money.value(dados.fatura.total)} currency={money.currency} />
              </span>
            </div>
          </>
        )}
      </QueryState>
    </Card>
  )
}

// ------------------------------------------------------------------ diálogos

function PayInvoiceDialog({
  open,
  onClose,
  card,
  origens,
  money,
}: {
  open: boolean
  onClose: () => void
  card: CardInfo
  origens: Account[]
  money: Money
}) {
  return (
    <Dialog open={open} title={`Pagar fatura · ${card.nome}`} onClose={onClose}>
      <PayInvoiceForm card={card} origens={origens} money={money} onDone={onClose} />
    </Dialog>
  )
}

function PayInvoiceForm({
  card,
  origens,
  money,
  onDone,
}: {
  card: CardInfo
  origens: Account[]
  money: Money
  onDone: () => void
}) {
  const sugerido = card.faturaFechada && card.faturaFechada.diasAteVencer >= 0 ? card.faturaFechada.total : Math.max(0, -card.saldoAtual)
  const [de, setDe] = useState<number | ''>(origens[0]?.id ?? '')
  const [valor, setValor] = useState(sugerido > 0 ? sugerido.toFixed(2).replace('.', ',') : '')
  const [data, setData] = useState(todayIso)
  const pagar = useApiMutation<object>('POST', () => '/transfers')

  const v = parseMoney(valor)
  const erros = {
    valor: erroValor(valor) ?? erroDoCampo(pagar.error, 'valor'),
    data: erroData(data) ?? erroDoCampo(pagar.error, 'data'),
  }
  return (
    <DialogForm
      submitLabel="Registrar pagamento"
      pending={pagar.isPending}
      error={pagar.error}
      onCancel={onDone}
      onSubmit={() => {
        if (temErro(erros) || v === null || de === '') return
        pagar.mutate(
          { deAccountId: de, paraAccountId: card.id, valor: v, descricao: 'Pagamento da fatura', data },
          { onSuccess: onDone },
        )
      }}
    >
      <p className="text-body text-text-muted">
        Vira uma transferência: sai da conta escolhida e abate a dívida do cartão. Não conta como gasto.
      </p>
      <AccountSelect accounts={origens} value={de} onChange={setDe} label="Pagar com" />
      <div className="grid grid-cols-2 gap-3">
        <Field label={`Valor (${card.moeda})`} error={erros.valor} hint={sugerido > 0 ? `Sugerido: ${money.format(sugerido)}` : undefined}>
          <TextInput required inputMode="decimal" aria-invalid={!!erros.valor} value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" />
        </Field>
        <Field label="Data" error={erros.data}>
          <TextInput required type="date" {...limitesDeData()} aria-invalid={!!erros.data} value={data} onChange={(e) => setData(e.target.value)} />
        </Field>
      </div>
    </DialogForm>
  )
}

function NewCardDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} title="Novo cartão" onClose={onClose}>
      <NewCardForm onDone={onClose} />
    </Dialog>
  )
}

function NewCardForm({ onDone }: { onDone: () => void }) {
  const { moeda } = useScope()
  const [nome, setNome] = useState('')
  const [instituicao, setInstituicao] = useState('')
  const [m, setM] = useState<Moeda>(moeda ?? 'BRL')
  const [limite, setLimite] = useState('')
  const [fecha, setFecha] = useState('')
  const [vence, setVence] = useState('')
  const [divida, setDivida] = useState('')
  const criar = useApiMutation<object>('POST', () => '/accounts')

  const lim = lerValor(limite)?.n ?? null
  const dev = divida ? (lerValor(divida)?.n ?? null) : 0
  const dia = (s: string) => (/^\d{1,2}$/.test(s) && +s >= 1 && +s <= 31 ? +s : null)
  const campo = (c: string) => erroDoCampo(criar.error, c)
  const erros = {
    nome: campo('nome'),
    instituicao: campo('instituicao'),
    limite: erroValor(limite, 'zero-ou-mais') ?? campo('limite'),
    fecha: erroDia(fecha) ?? campo('diaFechamento'),
    vence: erroDia(vence) ?? campo('diaVencimento'),
    divida: erroValor(divida, 'zero-ou-mais') ?? campo('saldoInicial'),
  }
  const invalido = temErro(erros)

  return (
    <DialogForm
      submitLabel="Criar cartão"
      pending={criar.isPending}
      error={criar.error}
      onCancel={onDone}
      onSubmit={() => {
        if (invalido || lim === null || dev === null || dia(fecha) === null || dia(vence) === null) return
        criar.mutate(
          {
            nome: nome.trim(),
            instituicao: instituicao.trim() || null,
            moeda: m,
            tipo: 'CARTAO',
            limite: lim,
            diaFechamento: dia(fecha),
            diaVencimento: dia(vence),
            saldoInicial: dev ? -dev : 0,
          },
          { onSuccess: onDone },
        )
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Nome" error={erros.nome} hint={contagem(nome, LIMITES.nome)}>
          <TextInput required maxLength={LIMITES.nome} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Roxinho" />
        </Field>
        <Field label="Banco" error={erros.instituicao} hint={contagem(instituicao, LIMITES.nome)}>
          <TextInput maxLength={LIMITES.nome} value={instituicao} onChange={(e) => setInstituicao(e.target.value)} placeholder="Nubank" />
        </Field>
        <MenuCampo<Moeda> label="Moeda" value={m} onChange={setM} options={(['BRL', 'EUR', 'USD'] as Moeda[]).map((x) => ({ value: x, label: x }))} />
        <Field label="Limite" error={erros.limite}>
          <TextInput required inputMode="decimal" aria-invalid={!!erros.limite} value={limite} onChange={(e) => setLimite(e.target.value)} placeholder="5.000,00" />
        </Field>
        <Field label="Dia do fechamento" error={erros.fecha}>
          <TextInput required inputMode="numeric" maxLength={2} aria-invalid={!!erros.fecha} value={fecha} onChange={(e) => setFecha(e.target.value)} placeholder="3" />
        </Field>
        <Field label="Dia do vencimento" error={erros.vence}>
          <TextInput required inputMode="numeric" maxLength={2} aria-invalid={!!erros.vence} value={vence} onChange={(e) => setVence(e.target.value)} placeholder="10" />
        </Field>
      </div>
      <Field label="Quanto já deve hoje (opcional)" error={erros.divida} hint="Fatura em aberto antes de começar a usar o Cofrinho.">
        <TextInput inputMode="decimal" aria-invalid={!!erros.divida} value={divida} onChange={(e) => setDivida(e.target.value)} placeholder="0,00" />
      </Field>
    </DialogForm>
  )
}
