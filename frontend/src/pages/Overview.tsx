import { useByCategory, useCategories, useDailyBalance, useMe, useMonthly, useSummary } from '../api/hooks'
import { useScope } from '../app/scope'
import { CategoryDonut } from '../components/CategoryDonut'
import { DailyBalanceChart } from '../components/DailyBalanceChart'
import { KpiCards } from '../components/KpiCards'
import { MonthlyChart } from '../components/MonthlyChart'
import { PageHeader } from '../components/ui'
import { useMoney } from '../lib/fx'
import { CurrencyNote, NoAccounts, ScopeGate } from './common'

function saudacao(d = new Date()): string {
  const h = d.getHours()
  return h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

export function Overview() {
  const me = useMe(true)
  const nome = me.data?.nome.split(' ')[0]
  return (
    <>
      <PageHeader
        title={nome ? `${saudacao()}, ${nome}` : saudacao()}
        subtitle="Veja como o seu dinheiro está se comportando este mês."
      />
      <ScopeGate empty={<NoAccounts />}>
        <OverviewContent />
      </ScopeGate>
    </>
  )
}

function OverviewContent() {
  const { params, ready, moeda, display } = useScope()
  const categories = useCategories()
  const summary = useSummary(params, ready)
  const byCategory = useByCategory(params, ready)
  const daily = useDailyBalance(params, ready)
  const monthly = useMonthly(params, ready)
  const money = useMoney(moeda, display)

  return (
    <>
      <CurrencyNote money={money} source={moeda} />
      <KpiCards summary={summary.data} money={money} isLoading={summary.isPending} error={summary.error} />
      <div className="grid gap-5 lg:grid-cols-2">
        <CategoryDonut
          data={byCategory.data}
          categories={categories.data ?? []}
          money={money}
          isLoading={byCategory.isPending}
          error={byCategory.error}
        />
        <DailyBalanceChart data={daily.data} money={money} isLoading={daily.isPending} error={daily.error} />
      </div>
      <MonthlyChart data={monthly.data} money={money} isLoading={monthly.isPending} error={monthly.error} />
    </>
  )
}
