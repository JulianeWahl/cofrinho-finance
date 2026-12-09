import type { DisplayCurrency, Moeda } from '../api/types'

/** Cotações com base EUR (formato do Frankfurter/BCE). rates.EUR é sempre 1. */
export interface Rates {
  date: string
  rates: Record<DisplayCurrency, number>
}

/**
 * Converte um valor entre moedas usando cotações de base EUR.
 * Retorna null se a conversão for necessária mas não houver cotação.
 */
export function convert(
  amount: number,
  from: Moeda | DisplayCurrency,
  to: DisplayCurrency,
  rates: Rates | null | undefined,
): number | null {
  if (from === to) return amount
  if (!rates) return null
  const rFrom = rates.rates[from]
  const rTo = rates.rates[to]
  if (!rFrom || !rTo) return null
  return (amount / rFrom) * rTo
}

const formatters = new Map<string, Intl.NumberFormat>()

function formatter(currency: string, compact: boolean): Intl.NumberFormat {
  const key = `${currency}:${compact}`
  let f = formatters.get(key)
  if (!f) {
    f = new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency,
      ...(compact ? { notation: 'compact', maximumFractionDigits: 1 } : {}),
    })
    formatters.set(key, f)
  }
  return f
}

/** 1234.5 → "R$ 1.234,50" (ou "€ 1.234,50", "US$ 1.234,50"). */
export function formatMoney(value: number, currency: string): string {
  return formatter(currency, false).format(value)
}

/** Para eixos: 12500 → "R$ 12,5 mil". */
export function formatMoneyCompact(value: number, currency: string): string {
  return formatter(currency, true).format(value)
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** "2026-11-05" → "05/11/2026" (sem passar por Date, para não sofrer com fuso). */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

/** "2026-11-05" → "05/11". */
export function formatDayMonth(iso: string): string {
  const [, m, d] = iso.split('-')
  return `${d}/${m}`
}

/** "2026-11" → "nov/26". */
export function formatMonth(yearMonth: string): string {
  const [y, m] = yearMonth.split('-')
  return `${MESES[Number(m) - 1]}/${y.slice(2)}`
}

/** Primeiro e último dia do mês corrente (fuso do navegador), em AAAA-MM-DD. */
export function currentMonthRange(now = new Date()): { from: string; to: string } {
  const y = now.getFullYear()
  const m = now.getMonth()
  const pad = (n: number) => String(n).padStart(2, '0')
  const last = new Date(y, m + 1, 0).getDate()
  return { from: `${y}-${pad(m + 1)}-01`, to: `${y}-${pad(m + 1)}-${pad(last)}` }
}

/**
 * Valor digitado → número positivo com 2 casas, ou null.
 * Aceita "25,90", "25.90", "3.600,00", "5.000" (milhar) e "R$ 10".
 */
export function parseMoney(input: string): number | null {
  let s = input.replace(/R\$|€|US\$|\s/g, '')
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '')
  if (!/^\d+(\.\d+)?$/.test(s)) return null
  const n = Math.round(Number(s) * 100) / 100
  return n > 0 ? n : null
}
