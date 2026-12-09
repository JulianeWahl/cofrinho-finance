import { useState } from 'react'

import {
  useCategoryComparison,
  useHeatmap,
  useInsights,
  useMe,
  useMonthly,
  useSpendingPace,
  useSummary,
} from '../api/hooks'
import type { Nivel } from '../api/types'
import { useScope } from '../app/scope'
import { MonthlyChart } from '../components/MonthlyChart'
import { MonthNav } from '../components/MonthNav'
import { AccountsCard } from '../components/overview/AccountsCard'
import { CategoryBreakdown } from '../components/overview/CategoryBreakdown'
import { InsightHero } from '../components/overview/InsightHero'
import { MonthStats } from '../components/overview/MonthStats'
import { PaceChart } from '../components/overview/PaceChart'
import { SpendingCalendar } from '../components/overview/SpendingCalendar'
import { PageHeader } from '../components/ui'
import { useMoney } from '../lib/fx'
import { currentMonth, monthRange, todayIso } from '../lib/month'
import { replaceQuery, useRouteQuery } from '../lib/router'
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
      <PageHeader
        title={nome ? `${saudacao()}, ${nome}` : saudacao()}
        subtitle="Veja como o seu dinheiro está se comportando."
        actions={<MonthNav value={mes} onChange={(m) => replaceQuery({ mes: m === atual ? undefined : m })} />}
      />
      <ScopeGate empty={<NoAccounts />}>
        <OverviewContent mes={mes} />
      </ScopeGate>
    </>
  )
}

function OverviewContent({ mes }: { mes: string }) {
  const { params, ready, moeda, display, accounts, scope } = useScope()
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

  const contas =
    scope.kind === 'account' ? accounts.filter((a) => a.id === scope.id) : accounts.filter((a) => a.moeda === moeda)

  return (
    <>
      <CurrencyNote money={money} source={moeda} />
      <InsightHero data={insights.data} isLoading={insights.isPending} error={insights.error} />
      <MonthStats summary={summary.data} money={money} isLoading={summary.isPending} error={summary.error} hoje={hoje} />

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <PaceChart data={pace.data} money={money} isLoading={pace.isPending} error={pace.error} />
        </div>
        <div className="lg:col-span-2">
          <CategoryBreakdown
            data={categorias.data}
            money={money}
            nivel={nivel}
            onNivel={setNivel}
            isLoading={categorias.isPending}
            error={categorias.error}
          />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <SpendingCalendar mes={mes} data={heatmap.data} money={money} isLoading={heatmap.isPending} error={heatmap.error} />
        </div>
        <div className="lg:col-span-2">
          <AccountsCard accounts={contas} money={money} />
        </div>
      </div>

      <MonthlyChart data={monthly.data} money={money} isLoading={monthly.isPending} error={monthly.error} />
    </>
  )
}
