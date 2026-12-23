import type { DisplayCurrency, Moeda } from '../api/types'
import { convert } from './money'
import type { Rates } from './money'

/** Soma do saldo das contas por moeda (sem cartões, que são dívida). BRL primeiro. */
export function totalsByCurrency(accounts: { moeda: Moeda; tipo: string; saldoAtual: number }[]): [Moeda, number][] {
  const m = new Map<Moeda, number>()
  for (const a of accounts) if (a.tipo !== 'CARTAO') m.set(a.moeda, (m.get(a.moeda) ?? 0) + a.saldoAtual)
  return [...m.entries()].sort(([a], [b]) => (a === 'BRL' ? -1 : b === 'BRL' ? 1 : a.localeCompare(b)))
}

export interface Patrimonio {
  /** Moeda do total (a escolhida para exibir). */
  moeda: DisplayCurrency
  /** Tudo somado na moeda de exibição (o que tem cotação). */
  total: number
  /** Partes em outras moedas que já estão dentro do total, na moeda original ("inclui € 8.398,48"). */
  inclui: [Moeda, number][]
  /** Partes sem cotação: ficam fora do total e aparecem à parte. */
  semCotacao: [Moeda, number][]
}

/**
 * Patrimônio na moeda escolhida: converte o que der pela cotação do dia e lista
 * as outras moedas que entraram na conta (ou que ficaram de fora, sem cotação).
 */
export function patrimonio(totais: [Moeda, number][], moeda: DisplayCurrency, rates: Rates | null | undefined): Patrimonio {
  let total = 0
  const inclui: [Moeda, number][] = []
  const semCotacao: [Moeda, number][] = []
  for (const [m, v] of totais) {
    const convertido = convert(v, m, moeda, rates)
    if (convertido === null) {
      semCotacao.push([m, v])
      continue
    }
    // cada moeda convertida em centavos e só então somada (a mesma regra do servidor)
    total += m === moeda ? convertido : Math.round(convertido * 100) / 100
    if (m !== moeda) inclui.push([m, v])
  }
  return { moeda, total, inclui, semCotacao }
}
