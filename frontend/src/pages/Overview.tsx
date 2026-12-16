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
import type { Nivel } from '../api/types'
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
import { useMoney } from '../lib/fx'
import { currentMonth, monthRange, todayIso } from '../lib/month'
import { href, replaceQuery, useRouteQuery } from '../lib/router'
import { usePersistentState } from '../lib/usePersistentState'
import { CurrencyNote, NoAccounts, ScopeGate } from './common'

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

function OverviewContent({ mes }: { mes: string }) {
  const connect = useConnectAccount()
  const { params, ready, moeda, display, accounts, scope, setScope } = useScope()
  const [nivel, setNivel] = usePersistentState<Nivel>('cf.overview.nivel', 'CATEGORIA')
  const { from, to: fimDoMes } = monthRange(mes)
  // mês corrente: só até hoje (parcelas com data futura ainda não aconteceram)
  const [hoje] = useState(todayIso)
  const to = fimDoMes > hoje ? hoje : fimDoMes

  const insights = useInsights(params, mes, ready)
  const summary = useSummary(params, from, to, ready)
  const pace = useSpendingPace(params, mes, ready)
  const categorias = useCategoryComparison(params, mes, nivel, ready)
  const heatmap = useHeatmap(params, from, to, ready)
  const monthly = useMonthly(params, mes, ready)
  const money = useMoney(moeda, display)
  const cards = useCards()
  const installments = useInstallments()
  const subscriptions = useSubscriptions()
  const cartoes = (cards.data ?? []).filter((c) =>
    scope.kind === 'account' ? c.id === scope.id : c.moeda === moeda,
  )
  // uma conta escolhida no topo: conta só o que é dela (igual às páginas de Parcelas e Assinaturas)
  const daConta =
    scope.kind === 'account' && installments.data && subscriptions.data
      ? resumoDaConta(installments.data.itens, subscriptions.data.itens, scope.id, currentMonth())
      : undefined
  const parcelas = daConta?.parcelas ?? installments.data?.resumos.find((r) => r.moeda === moeda)
  const assinaturas = daConta?.assinaturas ?? subscriptions.data?.resumos.find((r) => r.moeda === moeda)

  // com uma conta só escolhida no topo, os cartões seguem o filtro: a tela avisa
  const contaFiltrada = scope.kind === 'account' ? accounts.find((a) => a.id === scope.id) : undefined

  const contas =
    scope.kind === 'account' ? accounts.filter((a) => a.id === scope.id) : accounts.filter((a) => a.moeda === moeda)

  return (
    <>
      <PatrimonioHero accounts={accounts} />
      <CurrencyNote money={money} source={moeda} />
      <InsightHero query={insights} />

      <OverviewKpis
        summary={summary}
        cards={cards}
        installments={installments}
        subscriptions={subscriptions}
        cartoes={cartoes}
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
                onClick={() => setScope({ kind: 'moeda', moeda: contaFiltrada.moeda })}
                className="hit-44 font-semibold text-brand-text underline-offset-2 hover:underline"
              >
                ver todas
              </button>
            </p>
          )}
          {cartoes.length === 0 ? (
            <p className="rounded-card border border-dashed border-border p-6 text-center text-body text-text-muted">
              {contaFiltrada
                ? `${contaFiltrada.nome} não é um cartão.`
                : `Nenhum cartão em ${moeda}.`}{' '}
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
                <FlipCard key={c.id} card={c} money={money} className="shrink-0 snap-center" />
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
          <AccountsCard accounts={contas} money={money} />
        </div>
      </div>

      <MonthlyChart query={monthly} money={money} />
    </>
  )
}
