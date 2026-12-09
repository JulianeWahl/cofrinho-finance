import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { useApiMutation, useCards, useInvoice, useInvoiceHistory } from '../api/hooks'
import type { Account, CardInfo, InvoiceSummary, Moeda } from '../api/types'
import { useScope } from '../app/scope'
import { AccountSelect, Dialog, DialogForm, Field, TextInput } from '../components/forms'
import { Badge, Button, Card, inputClass, Empty, EmptyState, ErrorMessage, PageHeader, ProgressBar, Segmented, Spinner, StatTile } from '../components/ui'
import { useChartTheme } from '../lib/chartTheme'
import { useMoney } from '../lib/fx'
import type { Money } from '../lib/fx'
import { formatDate, formatDayMonth, formatMoneyCompact, formatMonth, parseMoney } from '../lib/money'
import { monthLabel, todayIso } from '../lib/month'
import { replaceQuery, useRouteQuery } from '../lib/router'
import { CurrencyNote, NoAccounts, ScopeGate } from './common'

export function CardsPage() {
  const [novo, setNovo] = useState(false)
  return (
    <>
      <PageHeader
        title="Cartões"
        subtitle="Limite, fatura aberta e o que vence a seguir."
        actions={
          <Button variant="primary" onClick={() => setNovo(true)}>
            + Novo cartão
          </Button>
        }
      />
      <ScopeGate empty={<NoAccounts />}>
        <CardsContent />
      </ScopeGate>
      <NewCardDialog open={novo} onClose={() => setNovo(false)} />
    </>
  )
}

function CardsContent() {
  const { scope, moeda, display, accounts } = useScope()
  const cards = useCards()
  const q = useRouteQuery()
  const money = useMoney(moeda, display)

  if (cards.error) return <ErrorMessage error={cards.error} />
  if (cards.isPending) return <Spinner />

  // escopo de uma conta: se for cartão, só ele; senão, os cartões da mesma moeda
  const doEscopo =
    scope.kind === 'account' && cards.data.some((c) => c.id === scope.id)
      ? cards.data.filter((c) => c.id === scope.id)
      : cards.data.filter((c) => c.moeda === moeda)

  if (doEscopo.length === 0) {
    return (
      <Card>
        <EmptyState title={`Nenhum cartão em ${moeda}`}>
          Cadastre um cartão com o dia de fechamento e de vencimento e o cofrinho monta as faturas sozinho.
        </EmptyState>
      </Card>
    )
  }

  const pedido = Number(q.get('cartao'))
  const card = doEscopo.find((c) => c.id === pedido) ?? doEscopo[0]
  const origens = accounts.filter((a) => a.tipo !== 'CARTAO' && a.moeda === card.moeda)

  return (
    <>
      <CurrencyNote money={money} source={moeda} />
      {doEscopo.length > 1 && (
        <Segmented
          label="Cartão"
          value={String(card.id)}
          options={doEscopo.map((c) => ({ value: String(c.id), label: `💳 ${c.nome}` }))}
          onChange={(v) => replaceQuery({ cartao: v, fatura: undefined })}
        />
      )}
      <CardOverview key={card.id} card={card} money={money} origens={origens} faturaPedida={q.get('fatura')} />
    </>
  )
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

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_1fr]">
        <CardVisual card={card} money={money} />
        <div className="grid grid-cols-2 gap-3">
          <StatTile
            label="Fatura aberta"
            value={money.format(card.faturaAtual.total)}
            hint={`fecha em ${formatDayMonth(card.faturaAtual.fechamento)} · ${card.faturaAtual.quantidade} compras`}
          />
          {fechada ? (
            <StatTile
              label="Fatura fechada"
              value={money.format(fechada.total)}
              tone={fechada.diasAteVencer <= 3 ? 'text-warning' : ''}
              hint={venceEm(fechada)}
            />
          ) : (
            <StatTile label="Próximo vencimento" value={formatDate(card.faturaAtual.vencimento)} hint={venceEm(card.faturaAtual)} />
          )}
          <StatTile
            label="Limite disponível"
            value={money.format(Math.max(0, card.disponivel))}
            tone={pct >= 80 ? 'text-negative' : ''}
            hint={`de ${money.format(card.limite)}`}
          />
          <div className="flex min-w-0 flex-col justify-between gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
            <p className="text-xs font-semibold text-muted">Em dívida hoje</p>
            <p className="truncate text-lg font-extrabold tracking-tight tabular-nums sm:text-2xl">
              {money.format(Math.max(0, -card.saldoAtual))}
            </p>
            <Button variant="primary" onClick={() => setPagar(true)} disabled={origens.length === 0}>
              Pagar fatura
            </Button>
          </div>
        </div>
      </div>

      <Card
        title="Faturas mês a mês"
        subtitle="Toque numa barra para ver a fatura. As mais claras à direita são faturas futuras, só com as parcelas já programadas."
      >
        {historico.error ? (
          <ErrorMessage error={historico.error} />
        ) : historico.isPending ? (
          <Spinner />
        ) : (
          <InvoiceChart faturas={faturas} aberta={card.faturaAtual.mes} selecionada={mes} money={money} />
        )}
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

/** Cartão desenhado: nome, banco, uso do limite e datas. */
function CardVisual({ card, money }: { card: CardInfo; money: Money }) {
  const pct = card.percentualUsado
  return (
    <div className="flex flex-col gap-4 rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
      <div className="relative flex aspect-[1.586] flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br from-brand to-brand-strong p-5 text-on-brand">
        <span className="absolute -top-10 -right-10 size-40 rounded-full bg-white/10" aria-hidden />
        <span className="absolute -bottom-16 -left-8 size-44 rounded-full bg-black/10" aria-hidden />
        <div className="relative flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-lg font-extrabold tracking-tight">{card.nome}</p>
            <p className="truncate text-xs opacity-80">{card.instituicao ?? 'Cartão de crédito'}</p>
          </div>
          <span className="rounded-md bg-white/20 px-2 py-0.5 text-[11px] font-bold">{card.moeda}</span>
        </div>
        <div className="relative">
          <span className="mb-3 block h-7 w-10 rounded-md bg-gradient-to-br from-amber-200 to-amber-400 opacity-90" aria-hidden />
          <p className="text-xs opacity-80">
            Fecha dia {card.diaFechamento} · vence dia {card.diaVencimento}
          </p>
        </div>
      </div>
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span className="font-semibold">{money.format(card.usado)} usados</span>
          <span className="text-xs text-muted tabular-nums">{Math.round(pct)}%</span>
        </div>
        <ProgressBar
          value={pct}
          label="Limite usado"
          tone={pct >= 80 ? 'negative' : pct >= 50 ? 'warning' : 'positive'}
        />
        <p className="text-[11px] text-muted">Inclui parcelas que ainda vão vencer, como no app do banco.</p>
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
  if (faturas.every((f) => f.total === 0)) return <Empty>Nenhuma compra neste cartão ainda.</Empty>
  const points = faturas.map((f) => ({ ...f, exib: money.value(f.total) }))
  const opacity = (f: InvoiceSummary) => (f.mes === selecionada ? 1 : f.mes > aberta ? 0.45 : 0.65)

  return (
    <div className="h-64">
      <ResponsiveContainer>
        <BarChart data={points} barCategoryGap="22%" margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={theme.grid} vertical={false} />
          <XAxis
            dataKey="mes"
            tickFormatter={formatMonth}
            tick={{ fill: theme.axis, fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: theme.grid }}
            interval="preserveStartEnd"
            minTickGap={8}
          />
          <YAxis
            tickFormatter={(v: number) => formatMoneyCompact(v, money.currency)}
            tick={{ fill: theme.axis, fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            width={68}
          />
          <Tooltip
            cursor={{ fill: theme.grid, opacity: 0.5 }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const f = payload[0].payload as (typeof points)[number]
              const futura = f.mes > aberta
              return (
                <div className="rounded-xl border border-line bg-surface px-3 py-2 text-xs shadow-card">
                  <p className="mb-1 font-medium">
                    Fatura de {monthLabel(f.mes)} {f.mes === aberta ? '· aberta' : futura ? '· futura' : ''}
                  </p>
                  <p className="tabular-nums">{money.format(f.total)}</p>
                  <p className="text-muted">
                    {f.quantidade} {futura ? 'parcelas programadas' : 'lançamentos'} · vence {formatDate(f.vencimento)}
                  </p>
                </div>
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
                fill={theme.series[0]}
                fillOpacity={opacity(p)}
                stroke={p.mes === selecionada ? theme.text : 'none'}
                strokeWidth={p.mes === selecionada ? 1.5 : 0}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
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
          <Button variant="ghost" aria-label="Fatura anterior" disabled={!prev} onClick={() => replaceQuery({ fatura: prev })}>
            ‹
          </Button>
          <Button variant="ghost" aria-label="Próxima fatura" disabled={!next} onClick={() => replaceQuery({ fatura: next })}>
            ›
          </Button>
        </div>
      }
    >
      {fatura.error ? (
        <ErrorMessage error={fatura.error} />
      ) : !fatura.data ? (
        <Spinner />
      ) : fatura.data.transacoes.length === 0 ? (
        <Empty>Nenhum lançamento nesta fatura.</Empty>
      ) : (
        <>
          <ul className="-mx-5 divide-y divide-line sm:-mx-6">
            {fatura.data.transacoes.map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-5 py-2.5 sm:px-6">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-base" aria-hidden>
                  {t.transferId ? '↔️' : (t.categoryIcone ?? '💳')}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{t.descricao || t.categoryNome || 'Sem descrição'}</p>
                  <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                    {formatDate(t.data)}
                    {t.categoryNome && <span>· {t.categoryNome}</span>}
                    {t.parcelaNumero !== null && (
                      <Badge tone="info">
                        {t.parcelaNumero}/{t.totalParcelas}
                      </Badge>
                    )}
                  </p>
                </div>
                <span className={`text-sm font-bold tabular-nums ${t.tipo === 'RECEITA' ? 'text-positive' : ''}`}>
                  {t.tipo === 'RECEITA' ? '+ ' : ''}
                  {money.format(t.valor)}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-sm">
            <span className="text-muted">Total da fatura</span>
            <span className="font-extrabold tabular-nums">{money.format(fatura.data.fatura.total)}</span>
          </div>
        </>
      )}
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
  return (
    <DialogForm
      submitLabel="Registrar pagamento"
      pending={pagar.isPending}
      error={pagar.error ?? (valor && v === null ? new Error('Valor inválido.') : null)}
      onCancel={onDone}
      onSubmit={() => {
        if (v === null || de === '') return
        pagar.mutate(
          { deAccountId: de, paraAccountId: card.id, valor: v, descricao: 'Pagamento da fatura', data },
          { onSuccess: onDone },
        )
      }}
    >
      <p className="text-sm text-muted">
        Vira uma transferência: sai da conta escolhida e abate a dívida do cartão. Não conta como gasto.
      </p>
      <AccountSelect accounts={origens} value={de} onChange={setDe} label="Pagar com" />
      <div className="grid grid-cols-2 gap-3">
        <Field label={`Valor (${card.moeda})`} hint={sugerido > 0 ? `Sugerido: ${money.format(sugerido)}` : undefined}>
          <TextInput required inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" />
        </Field>
        <Field label="Data">
          <TextInput required type="date" value={data} onChange={(e) => setData(e.target.value)} />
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
  const { moeda, moedas } = useScope()
  const [nome, setNome] = useState('')
  const [instituicao, setInstituicao] = useState('')
  const [m, setM] = useState<Moeda>(moeda ?? 'BRL')
  const [limite, setLimite] = useState('')
  const [fecha, setFecha] = useState('')
  const [vence, setVence] = useState('')
  const [divida, setDivida] = useState('')
  const criar = useApiMutation<object>('POST', () => '/accounts')

  const lim = parseMoney(limite)
  const dev = divida ? parseMoney(divida) : 0
  const dia = (s: string) => (/^\d{1,2}$/.test(s) && +s >= 1 && +s <= 31 ? +s : null)
  const invalido =
    (limite && lim === null) || (divida && dev === null) || (fecha && dia(fecha) === null) || (vence && dia(vence) === null)

  return (
    <DialogForm
      submitLabel="Criar cartão"
      pending={criar.isPending}
      error={criar.error ?? (invalido ? new Error('Confira os valores: limite e dívida > 0, dias entre 1 e 31.') : null)}
      onCancel={onDone}
      onSubmit={() => {
        if (invalido || lim === null || dia(fecha) === null || dia(vence) === null) return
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
        <Field label="Nome">
          <TextInput required maxLength={60} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Roxinho" />
        </Field>
        <Field label="Banco">
          <TextInput maxLength={60} value={instituicao} onChange={(e) => setInstituicao(e.target.value)} placeholder="Nubank" />
        </Field>
        <Field label="Moeda">
          <select value={m} onChange={(e) => setM(e.target.value as Moeda)} className={`${inputClass} h-10`}>
            {[...new Set<Moeda>(['BRL', 'EUR', ...moedas])].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
        <Field label="Limite">
          <TextInput required inputMode="decimal" value={limite} onChange={(e) => setLimite(e.target.value)} placeholder="5.000,00" />
        </Field>
        <Field label="Dia do fechamento">
          <TextInput required inputMode="numeric" value={fecha} onChange={(e) => setFecha(e.target.value)} placeholder="3" />
        </Field>
        <Field label="Dia do vencimento">
          <TextInput required inputMode="numeric" value={vence} onChange={(e) => setVence(e.target.value)} placeholder="10" />
        </Field>
      </div>
      <Field label="Quanto já deve hoje (opcional)" hint="Fatura em aberto antes de começar a usar o cofrinho.">
        <TextInput inputMode="decimal" value={divida} onChange={(e) => setDivida(e.target.value)} placeholder="0,00" />
      </Field>
    </DialogForm>
  )
}
