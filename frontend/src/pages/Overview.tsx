import { useState } from 'react'

import {
  useCards,
  useCategoryComparison,
  useHeatmap,
  useInstallments,
  useInsights,
  useMe,
  useMonthly,
  useSpendingPace,
  useSubscriptions,
  useSummary,
} from '../api/hooks'
import type { CardInfo, Moeda, Nivel } from '../api/types'
import { useConnectAccount } from '../app/connect/ConnectAccount'
import { useScope } from '../app/scope'
import { ChartCard } from '../components/fancy/ChartCard'
import { FlipCard } from '../components/fancy/FlipCard'
import { MonthlyChart } from '../components/MonthlyChart'
import { MonthNav } from '../components/MonthNav'
import { AccountsCard } from '../components/overview/AccountsCard'
import { CategoryBreakdown } from '../components/overview/CategoryBreakdown'
import { InsightHero } from '../components/overview/InsightHero'
import { OverviewKpis } from '../components/overview/OverviewKpis'
import { PatrimonioHero } from '../components/overview/PatrimonioHero'
import { PaceChart } from '../components/overview/PaceChart'
import { SpendingCalendar } from '../components/overview/SpendingCalendar'
import { resumoDaConta } from '../lib/compromissos'
import { useConversor, useMoney } from '../lib/fx'
import type { Convertido } from '../lib/fx'
import { currentMonth, monthRange, todayIso } from '../lib/month'
import { href, replaceQuery, useRouteQuery } from '../lib/router'
import { usePersistentState } from '../lib/usePersistentState'
import { Segmented } from '../components/ui'
import { ConvertedNote, NoAccounts, ScopeGate } from './common'

function saudacao(d = new Date()): string {
  const h = d.getHours()
  return h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

export function Overview() {
  const me = useMe(true)
  const nome = me.data?.nome.split(' ')[0]
  const query = useRouteQuery()
  const atual = currentMonth()
  const pedido = query.get('mes')
  const mes = pedido && /^\d{4}-\d{2}$/.test(pedido) && pedido <= atual ? pedido : atual

  return (
    <>
      <div className="relative">
        <div aria-hidden className="hero-glow pointer-events-none absolute -inset-x-10 -top-16 h-56 opacity-90" />
        <div className="relative flex flex-wrap items-end justify-between gap-3 pt-2 pb-1">
          <div>
            <h1 className="text-display sm:text-hero">
              {saudacao()}
              {nome ? (
                <>
                  ,<br className="sm:hidden" /> {nome}
                </>
              ) : null}
            </h1>
            <p className="mt-2 text-body text-text-muted">Veja como o seu dinheiro está se comportando.</p>
          </div>
          <MonthNav value={mes} onChange={(m) => replaceQuery({ mes: m === atual ? undefined : m })} />
        </div>
      </div>
      <ScopeGate empty={<NoAccounts />}>
        <OverviewContent mes={mes} />
      </ScopeGate>
    </>
  )
}

const SIMBOLO: Record<Moeda, string> = { BRL: 'R$', EUR: '€', USD: 'US$' }

/** Soma os resumos (parcelas, assinaturas) que caem na moeda dos números do mês, convertendo se preciso. */
function somaResumos<T extends { moeda: Moeda }>(
  resumos: T[] | undefined,
  campos: (keyof T)[],
  moedas: Moeda[],
  alvo: Moeda | undefined,
  conv: (v: number, de: Moeda) => Convertido,
): Partial<Record<keyof T, number>> | undefined {
  if (!resumos || !alvo) return undefined
  const out: Partial<Record<keyof T, number>> = {}
  for (const c of campos) out[c] = 0
  for (const r of resumos) {
    // só o que cai na moeda dos números (a própria, ou convertida para ela)
    if (!moedas.includes(r.moeda) || conv(1, r.moeda).currency !== alvo) continue
    for (const c of campos) {
      const bruto = r[c] as unknown as number
      // contagens (emAndamento, ativas) não se convertem; valores sim
      const valor: number = c === 'emAndamento' || c === 'ativas' ? bruto : conv(bruto, r.moeda).value
      out[c] = (out[c] ?? 0) + valor
    }
  }
  return out
}

/** Um cartão do carrossel, na moeda dele (ou convertido, com "Tudo em"). */
function CartaoNaMoeda({ card }: { card: CardInfo }) {
  const { display } = useScope()
  const money = useMoney(card.moeda, display)
  return <FlipCard card={card} money={money} className="shrink-0 snap-center" />
}

function OverviewContent({ mes }: { mes: string }) {
  const connect = useConnectAccount()
  const { params, paramsSemConversao, ready, moeda, display, accounts, contasDoEscopo, moedasDoEscopo, scope, setScope, separadas, foco, setFoco } =
    useScope()
  const [nivel, setNivel] = usePersistentState<Nivel>('cf.overview.nivel', 'CATEGORIA')
  const { from, to: fimDoMes } = monthRange(mes)
  // mês corrente: só até hoje (parcelas com data futura ainda não aconteceram)
  const [hoje] = useState(todayIso)
  const to = fimDoMes > hoje ? hoje : fimDoMes

  // textos do servidor ("o cofrinho notou") ficam numa moeda só, sem conversão
  const insights = useInsights(paramsSemConversao, mes, ready)
  const summary = useSummary(params, from, to, ready)
  const pace = useSpendingPace(params, mes, ready)
  const categorias = useCategoryComparison(params, mes, nivel, ready)
  const heatmap = useHeatmap(params, from, to, ready)
  const monthly = useMonthly(params, mes, ready)
  // as análises já chegam na moeda certa (o servidor converte quando pedido)
  const money = useMoney(moeda, null)
  const conv = useConversor(display)
  const cards = useCards()
  const installments = useInstallments()
  const subscriptions = useSubscriptions()

  const idsDoEscopo = new Set(contasDoEscopo.map((a) => a.id))
  const cartoes = (cards.data ?? []).filter((c) => idsDoEscopo.has(c.id))
  // números do mês numa moeda só: a dos gráficos (convertendo, com "Tudo em")
  const cartoesKpi = cartoes.flatMap((c) => {
    const limite = conv(c.limite, c.moeda)
    if (limite.currency !== moeda) return []
    return [{ ...c, limite: limite.value, disponivel: conv(c.disponivel, c.moeda).value }]
  })
  const contaAtual = scope.kind === 'account' ? accounts.find((a) => a.id === scope.id) : undefined
  // uma conta escolhida no topo: conta só o que é dela (igual às páginas de Parcelas e Assinaturas)
  const daConta =
    contaAtual && installments.data && subscriptions.data
      ? resumoDaConta(installments.data.itens, subscriptions.data.itens, contaAtual.id, currentMonth())
      : undefined
  const moedasKpi = display ? moedasDoEscopo : moeda ? [moeda] : []
  const parcelas = daConta
    ? {
        emAndamento: daConta.parcelas.emAndamento,
        parcelasDoMes: conv(daConta.parcelas.parcelasDoMes, contaAtual!.moeda).value,
      }
    : (somaResumos(installments.data?.resumos, ['emAndamento', 'parcelasDoMes'], moedasKpi, moeda, conv) as
        | { emAndamento: number; parcelasDoMes: number }
        | undefined)
  const assinaturas = daConta
    ? { ativas: daConta.assinaturas.ativas, gastoMensal: conv(daConta.assinaturas.gastoMensal, contaAtual!.moeda).value }
    : (somaResumos(subscriptions.data?.resumos, ['ativas', 'gastoMensal'], moedasKpi, moeda, conv) as
        | { ativas: number; gastoMensal: number }
        | undefined)

  const contaFiltrada = contaAtual

  return (
    <>
      <PatrimonioHero accounts={accounts} />
      {separadas && foco && (
        <div className="flex flex-wrap items-center gap-3">
          <span id="foco-rotulo" className="text-body text-text-muted">
            Números e gráficos do mês em
          </span>
          <Segmented
            label="Moeda dos números e gráficos do mês"
            value={foco}
            onChange={setFoco}
            options={moedasDoEscopo.map((m) => ({ value: m, label: `${SIMBOLO[m]} ${m}` }))}
          />
        </div>
      )}
      {display && <ConvertedNote moedas={moedasDoEscopo} para={display} />}
      <InsightHero query={insights} />

      <OverviewKpis
        summary={summary}
        cards={cards}
        installments={installments}
        subscriptions={subscriptions}
        cartoes={cartoesKpi}
        parcelas={parcelas}
        assinaturas={assinaturas}
        money={money}
      />

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <PaceChart query={pace} money={money} />
        </div>
        <section aria-labelledby="cartoes-titulo" className="flex flex-col gap-3 lg:col-span-2">
          <div className="flex items-center justify-between px-1">
            <h2 id="cartoes-titulo" className="text-title">
              Cartões
            </h2>
            <a
              href={href('/panorama/cartoes')}
              className="hit-44 text-caption font-semibold text-brand-text underline-offset-2 hover:underline"
            >
              Ver todos →
            </a>
          </div>
          {contaFiltrada && (
            <p className="px-1 text-caption text-text-muted">
              Mostrando só {contaFiltrada.nome} ·{' '}
              <button
                type="button"
                onClick={() => setScope({ kind: 'todas' })}
                className="hit-44 font-semibold text-brand-text underline-offset-2 hover:underline"
              >
                ver todas
              </button>
            </p>
          )}
          {cartoes.length === 0 ? (
            <p className="rounded-card border border-dashed border-border p-6 text-center text-body text-text-muted">
              {contaFiltrada ? `${contaFiltrada.nome} não é um cartão.` : 'Nenhum cartão por aqui.'}{' '}
              {!contaFiltrada && (
                <button
                  type="button"
                  onClick={() => connect.open()}
                  className="hit-44 font-semibold text-brand-text underline-offset-2 hover:underline"
                >
                  Adicionar
                </button>
              )}
            </p>
          ) : (
            <div className="-mx-4 flex snap-x gap-4 overflow-x-auto overflow-y-hidden px-4 pb-2 scrollbar-none lg:mx-0 lg:flex-col lg:items-center lg:overflow-visible lg:px-0">
              {cartoes.map((c) => (
                <CartaoNaMoeda key={c.id} card={c} />
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <CategoryBreakdown query={categorias} money={money} nivel={nivel} onNivel={setNivel} />
        </div>
        <div className="lg:col-span-3">
          <SpendingCalendar mes={mes} query={heatmap} money={money} />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <ChartCard params={params} ready={ready} money={money} />
        </div>
        <div className="lg:col-span-2">
          <AccountsCard accounts={contasDoEscopo} display={display} />
        </div>
      </div>

      <MonthlyChart query={monthly} money={money} />
    </>
  )
}
