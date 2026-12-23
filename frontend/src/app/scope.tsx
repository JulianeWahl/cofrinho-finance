import { createContext, useContext, useEffect, useMemo } from 'react'
import type { ReactNode } from 'react'

import { useAccounts } from '../api/hooks'
import type { Account, DisplayCurrency, Moeda, ScopeParams } from '../api/types'
import { useToastSeHouver } from '../components/ui/Toast'
import { usePersistentState } from '../lib/usePersistentState'
import type { Scope } from './scopeKey'

export type { Scope } from './scopeKey'

/** BRL primeiro, depois EUR e USD. */
const ORDEM_MOEDAS: Moeda[] = ['BRL', 'EUR', 'USD']
const NOME_NOVA: Record<Moeda, string> = { BRL: 'real', EUR: 'euro', USD: 'dólar' }

interface ScopeState {
  accounts: Account[]
  isLoading: boolean
  error: unknown
  /** Moedas em que há contas (BRL primeiro): as abas do topo. */
  moedas: Moeda[]
  /** A aba de moeda escolhida: a tela inteira mostra só esta moeda (com a conversão desligada). */
  aba: Moeda | undefined
  setAba: (m: Moeda) => void
  /** Uma conta escolhida no menu "Suas contas" (null: todas as contas da aba). */
  contaId: number | null
  scope: Scope
  setScope: (s: Scope) => void
  /** Contas que entram no que está sendo visto. */
  contasDoEscopo: Account[]
  /** Moedas das contas vistas. */
  moedasDoEscopo: Moeda[]
  /** Configurações → Aparência: converter tudo para uma moeda (null: desligado, o padrão). */
  converter: Moeda | null
  setConverter: (m: Moeda | null) => void
  /** Moeda para converter valores na tela; null = cada valor na moeda da sua conta. */
  display: DisplayCurrency | null
  /** Parâmetros para as análises do servidor (com "exibir", ele converte antes de somar). */
  params: ScopeParams
  /** Parâmetros sem conversão, numa moeda só (textos do servidor). */
  paramsSemConversao: ScopeParams
  /** Só o filtro de contas: para listas em que cada linha tem a sua moeda. */
  paramsLista: ScopeParams
  /** Moeda dos valores que as análises devolvem neste escopo. */
  moeda: Moeda | undefined
  /** Pronto para consultar (contas carregadas e escopo válido). */
  ready: boolean
}

const ScopeContext = createContext<ScopeState | null>(null)

export function ScopeProvider({ children }: { children: ReactNode }) {
  const accounts = useAccounts()
  const toast = useToastSeHouver()
  const list = useMemo(() => accounts.data ?? [], [accounts.data])
  const moedas = useMemo(() => ORDEM_MOEDAS.filter((m) => list.some((a) => a.moeda === m)), [list])

  const [abaSalva, setAbaSalva] = usePersistentState<Moeda>('cf.moeda', 'BRL')
  const [contaId, setContaId] = usePersistentState<number | null>('cf.conta', null)
  const [converter, setConverter] = usePersistentState<Moeda | null>('cf.converter', null)
  const [conhecidas, setConhecidas] = usePersistentState<Moeda[]>('cf.moedas-conhecidas', [])

  const aba = moedas.includes(abaSalva) ? abaSalva : moedas[0]
  const conta = contaId === null ? undefined : list.find((a) => a.id === contaId)

  // conta salva que não existe mais: volta para todas
  useEffect(() => {
    if (accounts.data && contaId !== null && !conta) setContaId(null)
  }, [accounts.data, contaId, conta, setContaId])

  // moeda nova (ex.: primeiro OFX em dólar): a aba aparece sozinha, com um aviso
  useEffect(() => {
    if (!accounts.data) return
    const novas = moedas.filter((m) => !conhecidas.includes(m))
    if (novas.length === 0) return
    // na primeira vez (nada conhecido ainda) só aprende, sem avisar
    if (conhecidas.length > 0) {
      for (const m of novas) {
        toast?.({ title: `Primeira conta em ${NOME_NOVA[m]}`, description: `A aba ${m} apareceu no topo.`, tone: 'info' })
      }
    }
    setConhecidas([...conhecidas, ...novas])
  }, [accounts.data, moedas, conhecidas, setConhecidas, toast])

  const value = useMemo<ScopeState>(() => {
    const setAba = (m: Moeda) => {
      setAbaSalva(m)
      setContaId(null)
    }
    const setScope = (s: Scope) => {
      if (s.kind === 'account') {
        const a = list.find((x) => x.id === s.id)
        if (a) setAbaSalva(a.moeda)
        setContaId(s.id)
      } else {
        if (s.kind === 'moeda') setAbaSalva(s.moeda)
        setContaId(null)
      }
    }
    const scope: Scope = conta
      ? { kind: 'account', id: conta.id }
      : converter
        ? { kind: 'todas' }
        : { kind: 'moeda', moeda: aba ?? 'BRL' }
    const contasDoEscopo =
      scope.kind === 'account' ? list.filter((a) => a.id === scope.id) : scope.kind === 'moeda' ? list.filter((a) => a.moeda === scope.moeda) : list
    const moedasDoEscopo = ORDEM_MOEDAS.filter((m) => contasDoEscopo.some((a) => a.moeda === m))
    const display = converter
    const base: ScopeParams =
      scope.kind === 'account' ? { accountId: scope.id } : scope.kind === 'moeda' ? { moeda: scope.moeda } : {}
    const paramsSemConversao: ScopeParams = scope.kind === 'todas' ? (aba ? { moeda: aba } : {}) : base
    const unica = moedasDoEscopo.length === 1 ? moedasDoEscopo[0] : undefined
    let params: ScopeParams
    let moeda: Moeda | undefined
    if (display && (moedasDoEscopo.length > 1 || (unica && unica !== display))) {
      params = { ...base, exibir: display }
      moeda = display
    } else {
      params = paramsSemConversao
      moeda = paramsSemConversao.moeda ?? unica ?? aba
    }
    return {
      accounts: list,
      isLoading: accounts.isLoading,
      error: accounts.error,
      moedas,
      aba,
      setAba,
      contaId: conta?.id ?? null,
      scope,
      setScope,
      contasDoEscopo,
      moedasDoEscopo,
      converter,
      setConverter,
      display,
      params,
      paramsSemConversao,
      paramsLista: base,
      moeda,
      ready: !!accounts.data && list.length > 0,
    }
  }, [list, accounts.isLoading, accounts.error, accounts.data, moedas, aba, conta, converter, setConverter, setAbaSalva, setContaId])

  return <ScopeContext.Provider value={value}>{children}</ScopeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useScope(): ScopeState {
  const ctx = useContext(ScopeContext)
  if (!ctx) throw new Error('useScope fora do ScopeProvider')
  return ctx
}
