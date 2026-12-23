import type { ReactNode } from 'react'

import { useBancoAtivo } from '../api/hooks'
import type { Moeda } from '../api/types'
import { useConnectAccount } from '../app/connect/ConnectAccount'
import { useScope } from '../app/scope'
import { useQueryClient } from '@tanstack/react-query'

import { IconAlert, IconFile, IconPlus } from '../components/icons'
import { Button, ButtonLink, EmptyState, ErrorState, InfoDica, Skeleton } from '../components/ui'
import type { Money } from '../lib/fx'
import { descreverCotacao, useRates } from '../lib/fx'
import { href } from '../lib/router'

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
  const bancoAtivo = useBancoAtivo()
  return (
    <EmptyState
      cena="cofrinho"
      title="Seu cofrinho ainda está vazio"
      action={
        <div className="flex flex-wrap justify-center gap-2">
          {bancoAtivo === false && (
            <ButtonLink variant="primary" icon={IconFile} href={href('/config', { secao: 'importar' })}>
              Importar extrato (OFX)
            </ButtonLink>
          )}
          <Button variant={bancoAtivo === false ? 'secondary' : 'primary'} icon={IconPlus} onClick={() => connect.open()}>
            Adicionar conta
          </Button>
        </div>
      }
    >
      {bancoAtivo === false ? (
        <>
          Importe o extrato do banco (OFX), que já cria a conta na moeda certa, ou crie uma conta manual. Pelo bot também
          dá, com <code className="font-semibold">/add_conta Nubank BRL</code>.
        </>
      ) : (
        <>
          Conecte um banco ou crie uma conta manual. Pelo bot também dá, com{' '}
          <code className="font-semibold">/add_conta Nubank BRL</code>.
        </>
      )}
    </EmptyState>
  )
}

/** Aviso de conversão de moeda (só visual): qual cotação, de quando; ou que não há cotação. */
export function CurrencyNote({ money, source }: { money: Money; source?: Moeda | string }) {
  const de = source ?? money.source
  if (money.unavailable) {
    return (
      <p role="status" className="flex items-center gap-1.5 text-caption text-warning">
        <IconAlert className="size-3.5 shrink-0" />
        Sem cotação agora. Os valores ficam em {de}, sem conversão.
      </p>
    )
  }
  if (!money.converted) return null
  return (
    <p className="text-caption text-text-muted">
      Valores em {de} convertidos para {money.currency} pela {descreverCotacao(money.rateSource, money.rateDate)}. Só
      para exibição. Passe o mouse ou foque num valor para ver o original.
    </p>
  )
}

/** Aviso quando o servidor somou moedas diferentes convertidas (análises com "exibir"). */
/**
 * Com a conversão ligada e mais de uma moeda: um ⓘ com a cotação usada (sem aviso fixo na
 * tela). Vai ao lado do primeiro número da página.
 */
export function ConversaoDica({ moedas, para }: { moedas: Moeda[]; para: Moeda | null }) {
  const { data: rates } = useRates()
  const outras = para ? moedas.filter((m) => m !== para) : []
  if (!para || outras.length === 0) return null
  return (
    <InfoDica rotulo="Como os valores são convertidos">
      Tudo em {para}, com {outras.join(' e ')} convertido pela {descreverCotacao(rates?.fonte, rates?.date)}, só para exibição.
      Cada lançamento continua na moeda da sua conta.
    </InfoDica>
  )
}

/** Filtro do escopo para listas que trazem tudo (parcelamentos, assinaturas). */
// eslint-disable-next-line react-refresh/only-export-components
export function useScopeMatch(): (item: { moeda: Moeda; accountId: number }) => boolean {
  const { scope, moeda } = useScope()
  return (item) =>
    scope.kind === 'account' ? item.accountId === scope.id : scope.kind === 'moeda' ? item.moeda === moeda : true
}
