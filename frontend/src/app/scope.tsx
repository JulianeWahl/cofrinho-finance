import { createContext, useContext, useEffect, useMemo } from 'react'
import type { ReactNode } from 'react'

import { useAccounts } from '../api/hooks'
import type { Account, DisplayCurrency, Moeda, ScopeParams } from '../api/types'
import { usePersistentState } from '../lib/usePersistentState'

/**
 * O que está sendo visto: todas as contas de uma moeda (padrão) ou uma conta só.
 * Fica no topo do app e vale para todas as páginas.
 */
export type Scope = { kind: 'moeda'; moeda: Moeda } | { kind: 'account'; id: number }

interface ScopeState {
  accounts: Account[]
  isLoading: boolean
  error: unknown
  moedas: Moeda[]
  scope: Scope
  setScope: (s: Scope) => void
  /** Parâmetros para a API ({ accountId } ou { moeda }). */
  params: ScopeParams
  /** Moeda dos valores que a API devolve neste escopo. */
  moeda: Moeda | undefined
  /** Pronto para consultar (contas carregadas e escopo válido). */
  ready: boolean
  /** Moeda escolhida para exibir (conversão só visual). */
  display: DisplayCurrency
  setDisplay: (c: DisplayCurrency) => void
}

const ScopeContext = createContext<ScopeState | null>(null)

export function scopeKey(s: Scope): string {
  return s.kind === 'moeda' ? `moeda:${s.moeda}` : `conta:${s.id}`
}

export function parseScopeKey(k: string): Scope {
  return k.startsWith('moeda:') ? { kind: 'moeda', moeda: k.slice(6) as Moeda } : { kind: 'account', id: Number(k.slice(6)) }
}

export function ScopeProvider({ children }: { children: ReactNode }) {
  const accounts = useAccounts()
  const list = useMemo(() => accounts.data ?? [], [accounts.data])
  const moedas = useMemo(() => [...new Set(list.map((a) => a.moeda))].sort() as Moeda[], [list])

  const [scope, setScope] = usePersistentState<Scope>('cf.scope', { kind: 'moeda', moeda: 'BRL' })
  const [display, setDisplay] = usePersistentState<DisplayCurrency>('cf.currency', 'BRL')

  const valid =
    scope.kind === 'moeda' ? moedas.includes(scope.moeda) : list.some((a) => a.id === scope.id)

  // escopo salvo que não vale mais (conta apagada, moeda sem contas): volta ao padrão
  useEffect(() => {
    if (accounts.data && !valid && moedas.length > 0) {
      setScope({ kind: 'moeda', moeda: moedas.includes('BRL') ? 'BRL' : moedas[0] })
    }
  }, [accounts.data, valid, moedas, setScope])

  const value = useMemo<ScopeState>(() => {
    const params: ScopeParams = scope.kind === 'moeda' ? { moeda: scope.moeda } : { accountId: scope.id }
    const moeda = scope.kind === 'moeda' ? scope.moeda : list.find((a) => a.id === scope.id)?.moeda
    return {
      accounts: list,
      isLoading: accounts.isLoading,
      error: accounts.error,
      moedas,
      scope,
      setScope,
      params,
      moeda,
      ready: !!accounts.data && valid,
      display,
      setDisplay,
    }
  }, [list, accounts.isLoading, accounts.error, accounts.data, moedas, scope, setScope, valid, display, setDisplay])

  return <ScopeContext.Provider value={value}>{children}</ScopeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useScope(): ScopeState {
  const ctx = useContext(ScopeContext)
  if (!ctx) throw new Error('useScope fora do ScopeProvider')
  return ctx
}
