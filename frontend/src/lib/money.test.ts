import { describe, expect, it } from 'vitest'

import { convert, currentMonthRange, formatDate, formatDayMonth, formatMoney, formatMonth } from './money'
import type { Rates } from './money'

const rates: Rates = { date: '2026-12-04', rates: { EUR: 1, BRL: 6.0, USD: 1.2 } }

// Intl usa espaço não separável entre símbolo e número
const norm = (s: string) => s.replace(/ /g, ' ')

describe('convert', () => {
  it('mesma moeda não precisa de cotação', () => {
    expect(convert(10, 'BRL', 'BRL', null)).toBe(10)
  })
  it('converte via base EUR', () => {
    expect(convert(60, 'BRL', 'EUR', rates)).toBeCloseTo(10)
    expect(convert(10, 'EUR', 'BRL', rates)).toBeCloseTo(60)
    expect(convert(60, 'BRL', 'USD', rates)).toBeCloseTo(12)
  })
  it('sem cotação retorna null', () => {
    expect(convert(10, 'BRL', 'EUR', null)).toBeNull()
  })
})

describe('formatação', () => {
  it('moeda no padrão brasileiro', () => {
    expect(norm(formatMoney(1234.5, 'BRL'))).toBe('R$ 1.234,50')
    expect(norm(formatMoney(-25.9, 'BRL'))).toBe('-R$ 25,90')
    expect(norm(formatMoney(1234.5, 'EUR'))).toBe('€ 1.234,50')
    expect(norm(formatMoney(10, 'USD'))).toBe('US$ 10,00')
  })
  it('datas sem deslocamento de fuso', () => {
    expect(formatDate('2026-01-01')).toBe('01/01/2026')
    expect(formatDayMonth('2026-11-05')).toBe('05/11')
    expect(formatMonth('2026-11')).toBe('nov/26')
    expect(formatMonth('2027-01')).toBe('jan/27')
  })
  it('intervalo do mês corrente, inclusive fevereiro bissexto', () => {
    expect(currentMonthRange(new Date(2028, 1, 15))).toEqual({ from: '2028-02-01', to: '2028-02-29' })
    expect(currentMonthRange(new Date(2026, 11, 31))).toEqual({ from: '2026-12-01', to: '2026-12-31' })
  })
})
