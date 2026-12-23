import { createContext, useContext, useEffect, useMemo } from 'react'
import type { ReactNode } from 'react'

import { useAccounts } from '../api/hooks'
import type { Account, DisplayCurrency, Exibir, Moeda, ScopeParams } from '../api/types'
import { usePersistentState } from '../lib/usePersistentState'
import type { Scope } from './scopeKey'

export type { Scope } from './scopeKey'

/** BRL primeiro, depois EUR e USD. */
const ORDEM_MOEDAS: Moeda[] = ['BRL', 'EUR', 'USD']

interface ScopeState {
  accounts: Account[]
  isLoading: boolean
  error: unknown
  /** Moedas em que há contas (BRL primeiro). */
  moedas: Moeda[]
  scope: Scope
  setScope: (s: Scope) => void
  /** Contas que entram no que está sendo visto. */
  contasDoEscopo: Account[]
  /** Moedas das contas vistas. */
  moedasDoEscopo: Moeda[]
  /** "Exibir em": moedas separadas ou tudo numa moeda. */
  exibir: Exibir
  setExibir: (e: Exibir) => void
  /** Moeda para converter valores na tela; null = cada valor na moeda da sua conta. */
  display: DisplayCurrency | null
  /**
   * Com moedas separadas e contas em mais de uma moeda, os números do mês e os
   * gráficos mostram uma moeda por vez: esta.
   */
  foco: Moeda | undefined
  setFoco: (m: Moeda) => void
  /** true quando há mais de uma moeda e nada é convertido (a tela escolhe a moeda dos gráficos). */
  separadas: boolean
  /** Parâmetros para as análises do servidor (com "exibir", ele converte antes de somar). */
  params: ScopeParams
  /** Parâmetros sem conversão, numa moeda só (textos do servidor). */
  paramsSemConversao: ScopeParams
  /** Só o filtro de contas (todas, uma moeda, uma conta): para listas em que cada linha tem a sua moeda. */
  paramsLista: ScopeParams
  /** Moeda dos valores que as análises devolvem neste escopo. */
  moeda: Moeda | undefined
  /** Pronto para consultar (contas carregadas e escopo válido). */
  ready: boolean
}

const ScopeContext = createContext<ScopeState | null>(null)

export function ScopeProvider({ children }: { children: ReactNode }) {
  const accounts = useAccounts()
  const list = useMemo(() => accounts.data ?? [], [accounts.data])
  const moedas = useMemo(() => ORDEM_MOEDAS.filter((m) => list.some((a) => a.moeda === m)), [list])

  // chaves novas: com o seletor novo, todo mundo começa em "Todas · Moedas separadas"
  const [scope, setScope] = usePersistentState<Scope>('cf.contas', { kind: 'todas' })
  const [exibir, setExibir] = usePersistentState<Exibir>('cf.exibir', 'SEPARADAS')
  const [focoSalvo, setFoco] = usePersistentState<Moeda>('cf.foco', 'BRL')

  const valid =
    scope.kind === 'todas' ? true : scope.kind === 'moeda' ? moedas.includes(scope.moeda) : list.some((a) => a.id === scope.id)

  // escopo salvo que não vale mais (conta apagada, moeda sem contas): volta ao padrão
  useEffect(() => {
    if (accounts.data && !valid) setScope({ kind: 'todas' })
  }, [accounts.data, valid, setScope])

  const value = useMemo<ScopeState>(() => {
    const contasDoEscopo =
      scope.kind === 'todas'
        ? list
        : scope.kind === 'moeda'
          ? list.filter((a) => a.moeda === scope.moeda)
          : list.filter((a) => a.id === scope.id)
    const moedasDoEscopo = ORDEM_MOEDAS.filter((m) => contasDoEscopo.some((a) => a.moeda === m))
    const display = exibir === 'SEPARADAS' ? null : exibir
    const foco = moedasDoEscopo.includes(focoSalvo) ? focoSalvo : moedasDoEscopo[0]
    const separadas = display === null && moedasDoEscopo.length > 1

    const base: ScopeParams =
      scope.kind === 'account' ? { accountId: scope.id } : scope.kind === 'moeda' ? { moeda: scope.moeda } : {}
    const paramsSemConversao: ScopeParams = scope.kind === 'todas' ? (foco ? { moeda: foco } : {}) : base
    const unicaMoeda = moedasDoEscopo.length === 1 ? moedasDoEscopo[0] : undefined
    let params: ScopeParams
    let moeda: Moeda | undefined
    if (display && (moedasDoEscopo.length > 1 || (unicaMoeda && unicaMoeda !== display))) {
      params = { ...base, exibir: display }
      moeda = display
    } else {
      params = paramsSemConversao
      moeda = paramsSemConversao.moeda ?? unicaMoeda ?? foco
    }
    return {
      accounts: list,
      isLoading: accounts.isLoading,
      error: accounts.error,
      moedas,
      scope,
      setScope,
      contasDoEscopo,
      moedasDoEscopo,
      exibir,
      setExibir,
      display,
      foco,
      setFoco,
      separadas,
      params,
      paramsSemConversao,
      paramsLista: base,
      moeda,
      ready: !!accounts.data && valid && list.length > 0,
    }
  }, [list, accounts.isLoading, accounts.error, accounts.data, moedas, scope, setScope, valid, exibir, setExibir, focoSalvo, setFoco])

  return <ScopeContext.Provider value={value}>{children}</ScopeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useScope(): ScopeState {
  const ctx = useContext(ScopeContext)
  if (!ctx) throw new Error('useScope fora do ScopeProvider')
  return ctx
}
