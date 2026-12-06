import { useEffect, useMemo } from 'react'

import { useAccounts, useByCategory, useCategories, useDailyBalance, useMe, useMonthly, useSummary } from '../api/hooks'
import type { DisplayCurrency } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { CategoryDonut } from '../components/CategoryDonut'
import { DailyBalanceChart } from '../components/DailyBalanceChart'
import { Header } from '../components/Header'
import type { AccountSelection } from '../components/Header'
import { KpiCards } from '../components/KpiCards'
import { MonthlyChart } from '../components/MonthlyChart'
import { TransactionsTable } from '../components/TransactionsTable'
import { Empty, ErrorMessage, Spinner } from '../components/ui'
import { useMoney } from '../lib/fx'
import { usePersistentState } from '../lib/usePersistentState'

export function Dashboard() {
  const { logout } = useAuth()
  const me = useMe(true)
  const accounts = useAccounts()
  const categories = useCategories()

  const [selected, setSelected] = usePersistentState<AccountSelection>('cf.account', 'all')
  const [currency, setCurrency] = usePersistentState<DisplayCurrency>('cf.currency', 'BRL')

  const list = useMemo(() => accounts.data ?? [], [accounts.data])
  const moedas = new Set(list.map((a) => a.moeda))
  // "Todas" só faz sentido se não misturar moedas (o backend recusa somar BRL com EUR)
  const canSelectAll = list.length > 0 && moedas.size === 1
  const selectedValid =
    selected === 'all' ? canSelectAll : list.some((a) => a.id === selected)

  // seleção salva que não vale mais (conta removida, moedas misturadas): cai num padrão válido
  useEffect(() => {
    if (accounts.data && !selectedValid && list.length > 0) {
      setSelected(canSelectAll ? 'all' : list[0].id)
    }
  }, [accounts.data, selectedValid, canSelectAll, list, setSelected])

  const accountId = selected === 'all' ? undefined : selected
  const ready = !!accounts.data && selectedValid
  const source =
    accountId !== undefined ? list.find((a) => a.id === accountId)?.moeda : list[0]?.moeda

  // só consulta com uma seleção válida (evita um 422 antes de corrigir a seleção salva)
  const summary = useSummary(accountId, ready)
  const byCategory = useByCategory(accountId, ready)
  const daily = useDailyBalance(accountId, ready)
  const monthly = useMonthly(accountId, ready)
  const money = useMoney(source, currency)

  return (
    <div className="min-h-dvh">
      <Header
        userName={me.data?.nome}
        accounts={list}
        canSelectAll={canSelectAll}
        selected={selected}
        onSelect={setSelected}
        currency={currency}
        onCurrency={setCurrency}
        onLogout={logout}
      />

      <main className="mx-auto max-w-7xl space-y-4 px-4 py-6">
        {accounts.error ? (
          <ErrorMessage error={accounts.error} />
        ) : accounts.isLoading ? (
          <Spinner />
        ) : list.length === 0 ? (
          <Empty>
            Nenhuma conta ainda. Crie uma pelo bot do Telegram (<code>/add-conta Nubank BRL</code>) ou pela API.
          </Empty>
        ) : (
          <>
            {money.converted && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Valores convertidos de {source} para {currency} pela cotação de referência do BCE
                {money.rateDate ? ` de ${money.rateDate.split('-').reverse().join('/')}` : ''} — apenas para exibição.
              </p>
            )}
            {money.unavailable && (
              <p className="text-xs text-amber-700 dark:text-amber-400">
                ⚠ Cotação indisponível no momento: exibindo valores em {source}.
              </p>
            )}

            <KpiCards summary={summary.data} money={money} isLoading={summary.isPending} error={summary.error} />

            <div className="grid gap-4 lg:grid-cols-2">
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

            <TransactionsTable enabled={ready} accountId={accountId} categories={categories.data ?? []} currency={currency} />
          </>
        )}
      </main>
    </div>
  )
}
