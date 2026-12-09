import type { ReactNode } from 'react'

import type { Moeda } from '../api/types'
import { useScope } from '../app/scope'
import { EmptyState, ErrorMessage, Spinner } from '../components/ui'
import type { Money } from '../lib/fx'

/** Só mostra o conteúdo quando as contas carregaram e há pelo menos uma. */
export function ScopeGate({ children, empty }: { children: ReactNode; empty: ReactNode }) {
  const { error, isLoading, accounts } = useScope()
  if (error) return <ErrorMessage error={error} />
  if (isLoading) return <Spinner />
  if (accounts.length === 0) return <>{empty}</>
  return <>{children}</>
}

export function NoAccounts() {
  return (
    <EmptyState title="Seu cofrinho ainda está vazio">
      Crie a primeira conta pelo bot do Telegram, por exemplo <code className="font-semibold">/add-conta Nubank BRL</code>,
      e os números aparecem aqui.
    </EmptyState>
  )
}

/** Aviso de conversão de moeda (só visual) ou de cotação indisponível. */
export function CurrencyNote({ money, source }: { money: Money; source: Moeda | undefined }) {
  if (money.unavailable) {
    return <p className="text-xs text-warning">⚠ Cotação indisponível no momento: exibindo valores em {source}.</p>
  }
  if (!money.converted) return null
  return (
    <p className="text-xs text-muted">
      Valores convertidos de {source} para {money.currency} pela cotação de referência do BCE
      {money.rateDate ? ` de ${money.rateDate.split('-').reverse().join('/')}` : ''} — apenas para exibição.
    </p>
  )
}

/** Filtro do escopo para listas que trazem tudo (parcelamentos, assinaturas). */
// eslint-disable-next-line react-refresh/only-export-components
export function useScopeMatch(): (item: { moeda: Moeda; accountId: number }) => boolean {
  const { scope, moeda } = useScope()
  return (item) => (scope.kind === 'account' ? item.accountId === scope.id : item.moeda === moeda)
}
