import { useQuery } from '@tanstack/react-query'
import { useCallback } from 'react'

import type { DisplayCurrency, Moeda } from '../api/types'
import { convert, formatMoney, formatMoneyCompact } from './money'
import type { Rates } from './money'

/**
 * Cotações de referência do Banco Central Europeu via Frankfurter (gratuito, sem chave).
 * Usadas só para EXIBIÇÃO; os valores gravados continuam na moeda de cada conta.
 */
async function fetchRates(): Promise<Rates> {
  const res = await fetch('https://api.frankfurter.dev/v1/latest?base=EUR&symbols=BRL,USD')
  if (!res.ok) throw new Error(`Frankfurter ${res.status}`)
  const body = (await res.json()) as { date: string; rates: { BRL: number; USD: number } }
  return { date: body.date, rates: { EUR: 1, BRL: body.rates.BRL, USD: body.rates.USD } }
}

export function useRates() {
  return useQuery({ queryKey: ['fx-rates'], queryFn: fetchRates, staleTime: 6 * 3600_000, retry: 1 })
}

export interface Money {
  /** Moeda em que os valores estão sendo exibidos. */
  currency: string
  /** true se houve conversão (mostrar aviso de cotação). */
  converted: boolean
  /** true se a conversão foi pedida mas não há cotação (exibindo na moeda original). */
  unavailable: boolean
  rateDate?: string
  value: (amount: number) => number
  format: (amount: number) => string
  formatCompact: (amount: number) => string
}

/** Formatação de valores de uma moeda de origem na moeda de exibição escolhida. */
export function useMoney(source: Moeda | null | undefined, display: DisplayCurrency): Money {
  const { data: rates } = useRates()
  const from = source ?? display
  const canConvert = from === display || convert(1, from, display, rates) !== null
  const target = canConvert ? display : from

  const value = useCallback(
    (amount: number) => (canConvert ? (convert(amount, from, display, rates) ?? amount) : amount),
    [canConvert, from, display, rates],
  )

  return {
    currency: target,
    converted: from !== display && canConvert,
    unavailable: !canConvert,
    rateDate: rates?.date,
    value,
    format: (amount) => formatMoney(value(amount), target),
    formatCompact: (amount) => formatMoneyCompact(value(amount), target),
  }
}
