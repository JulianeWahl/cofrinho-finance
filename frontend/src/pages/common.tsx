import type { ReactNode } from 'react'

import type { Moeda } from '../api/types'
import { useConnectAccount } from '../app/connect/ConnectAccount'
import { useScope } from '../app/scope'
import { useQueryClient } from '@tanstack/react-query'

import { IconAlert, IconPlus } from '../components/icons'
import { Button, EmptyState, ErrorState, Skeleton } from '../components/ui'
import type { Money } from '../lib/fx'

/** Só mostra o conteúdo quando as contas carregaram e há pelo menos uma. */
export function ScopeGate({ children, empty }: { children: ReactNode; empty: ReactNode }) {
  const { error, isLoading, accounts } = useScope()
  const client = useQueryClient()
  if (error) return <ErrorState error={error} onRetry={() => void client.refetchQueries({ queryKey: ['accounts'] })} />
  if (isLoading) return <Skeleton className="h-64 w-full rounded-card" />
  if (accounts.length === 0) return <>{empty}</>
  return <>{children}</>
}

export function NoAccounts() {
  const connect = useConnectAccount()
  return (
    <EmptyState
      cena="cofrinho"
      title="Seu cofrinho ainda está vazio"
      action={
        <Button variant="primary" icon={IconPlus} onClick={() => connect.open()}>
          Adicionar conta
        </Button>
      }
    >
      Conecte um banco ou crie uma conta manual. Pelo bot também dá: <code className="font-semibold">/add_conta Nubank BRL</code>.
    </EmptyState>
  )
}

/** Aviso de conversão de moeda (só visual) ou de cotação indisponível. */
export function CurrencyNote({ money, source }: { money: Money; source: Moeda | undefined }) {
  if (money.unavailable) {
    return (
      <p role="status" className="flex items-center gap-1.5 text-caption text-warning">
        <IconAlert className="size-3.5 shrink-0" />
        Cotação indisponível no momento: exibindo valores em {source}.
      </p>
    )
  }
  if (!money.converted) return null
  return (
    <p className="text-caption text-text-muted">
      Valores convertidos de {source} para {money.currency} pela cotação de referência do BCE
      {money.rateDate ? ` de ${money.rateDate.split('-').reverse().join('/')}` : ''}. Só para exibição.
    </p>
  )
}

/** Filtro do escopo para listas que trazem tudo (parcelamentos, assinaturas). */
// eslint-disable-next-line react-refresh/only-export-components
export function useScopeMatch(): (item: { moeda: Moeda; accountId: number }) => boolean {
  const { scope, moeda } = useScope()
  return (item) => (scope.kind === 'account' ? item.accountId === scope.id : item.moeda === moeda)
}
