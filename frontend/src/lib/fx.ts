import { useQuery } from '@tanstack/react-query'
import { useCallback } from 'react'

import { api } from '../api/client'
import type { Cotacoes, DisplayCurrency, Moeda } from '../api/types'
import { convert, formatMoney, formatMoneyCompact } from './money'
import type { Rates } from './money'

/**
 * A cotação do app inteiro, vinda do servidor: PTAX do Banco Central (ou o BCE, se
 * a PTAX faltar). É a mesma usada no Patrimônio e nas somas do servidor, para um
 * valor nunca sair diferente em telas diferentes. Só para EXIBIÇÃO: o que está
 * gravado continua na moeda de cada conta.
 */
async function fetchRates(): Promise<Rates> {
  const c = await api<Cotacoes>('/cotacoes')
  return { date: c.data, fonte: c.fonte, rates: { ...c.reaisPor, BRL: 1 } }
}

export function useRates() {
  return useQuery({ queryKey: ['cotacoes'], queryFn: fetchRates, staleTime: 3600_000, retry: 1 })
}

export interface Money {
  /** Moeda em que os valores estão sendo exibidos. */
  currency: string
  /** Moeda de origem dos valores. */
  source: string
  /** true se houve conversão (mostrar a cotação usada e o valor original). */
  converted: boolean
  /** true se a conversão foi pedida mas não há cotação (exibindo na moeda original). */
  unavailable: boolean
  rateDate?: string
  rateSource?: 'PTAX' | 'BCE'
  value: (amount: number) => number
  format: (amount: number) => string
  formatCompact: (amount: number) => string
}

/**
 * Formatação de valores de uma moeda de origem. Com {@code display} nulo ("Moedas
 * separadas"), cada valor fica na sua moeda; com uma moeda, converte pela cotação do app.
 */
export function useMoney(source: Moeda | null | undefined, display: DisplayCurrency | null | undefined): Money {
  const { data: rates } = useRates()
  const from = source ?? display ?? 'BRL'
  const to = display ?? from
  const canConvert = from === to || convert(1, from, to, rates) !== null
  const target = canConvert ? to : from

  const value = useCallback(
    (amount: number) => (canConvert ? (convert(amount, from, to, rates) ?? amount) : amount),
    [canConvert, from, to, rates],
  )

  return {
    currency: target,
    source: from,
    converted: from !== to && canConvert,
    unavailable: !canConvert,
    rateDate: rates?.date,
    rateSource: rates?.fonte,
    value,
    format: (amount) => formatMoney(value(amount), target),
    formatCompact: (amount) => formatMoneyCompact(value(amount), target),
  }
}

/** "PTAX do Banco Central de 18/12/2026" (ou "cotação do BCE de …"). */
export function descreverCotacao(fonte: 'PTAX' | 'BCE' | undefined, data: string | undefined): string {
  const quem = fonte === 'BCE' ? 'cotação do BCE' : 'PTAX do Banco Central'
  return data ? `${quem} de ${data.split('-').reverse().join('/')}` : quem
}

export interface Convertido {
  value: number
  currency: Moeda
  /** o valor antes da conversão (só quando converteu) */
  original?: { value: number; currency: Moeda }
}

/**
 * Converte valores avulsos (de moedas diferentes) para a moeda de exibição; com
 * {@code display} nulo, ou sem cotação, devolve o valor na moeda original.
 */
export function useConversor(display: DisplayCurrency | null | undefined) {
  const { data: rates } = useRates()
  return useCallback(
    (valor: number, de: Moeda): Convertido => {
      if (!display || de === display) return { value: valor, currency: de }
      const v = convert(valor, de, display, rates)
      return v === null ? { value: valor, currency: de } : { value: v, currency: display, original: { value: valor, currency: de } }
    },
    [display, rates],
  )
}

/**
 * Soma valores de moedas diferentes sem nunca misturar moeda: converte o que der
 * (quando há moeda de exibição) e devolve um total por moeda, BRL primeiro.
 */
export function somaPorMoeda(
  itens: { valor: number; moeda: Moeda }[],
  conv: (valor: number, de: Moeda) => Convertido,
): [Moeda, number][] {
  // primeiro soma cada moeda na própria moeda; depois converte cada total uma vez, em
  // centavos (a mesma regra do servidor, para o mesmo valor nunca sair diferente)
  const porOrigem = new Map<Moeda, number>()
  for (const i of itens) porOrigem.set(i.moeda, (porOrigem.get(i.moeda) ?? 0) + i.valor)
  const m = new Map<Moeda, number>()
  for (const [de, total] of porOrigem) {
    const c = conv(total, de)
    const v = c.original ? Math.round(c.value * 100) / 100 : c.value
    m.set(c.currency, (m.get(c.currency) ?? 0) + v)
  }
  const ordem: Moeda[] = ['BRL', 'EUR', 'USD']
  return ordem.filter((k) => m.has(k)).map((k) => [k, m.get(k) ?? 0])
}
