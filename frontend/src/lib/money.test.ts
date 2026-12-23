import { describe, expect, it } from 'vitest'

import {
  convert,
  currentMonthRange,
  formatDate,
  formatDayMonth,
  formatMoney,
  formatMoneyCompact,
  formatMonth,
  formatSigned,
  MINUS,
  parseMoney,
  withSign,
} from './money'
import type { Rates } from './money'

const rates: Rates = { date: '2026-12-04', fonte: 'PTAX', rates: { BRL: 1, EUR: 6.0, USD: 5.0 } }

// Intl usa espaço não separável entre símbolo e número
const norm = (s: string) => s.replace(/ /g, ' ')

describe('convert', () => {
  it('mesma moeda não precisa de cotação', () => {
    expect(convert(10, 'BRL', 'BRL', null)).toBe(10)
  })
  it('converte passando pelo real', () => {
    expect(convert(60, 'BRL', 'EUR', rates)).toBeCloseTo(10)
    expect(convert(10, 'EUR', 'BRL', rates)).toBeCloseTo(60)
    expect(convert(60, 'BRL', 'USD', rates)).toBeCloseTo(12)
    expect(convert(10, 'EUR', 'USD', rates)).toBeCloseTo(12)
  })
  it('sem cotação retorna null', () => {
    expect(convert(10, 'BRL', 'EUR', null)).toBeNull()
  })
})

describe('formatação', () => {
  it('moeda no padrão brasileiro', () => {
    expect(norm(formatMoney(1234.5, 'BRL'))).toBe('R$ 1.234,50')
    expect(norm(formatMoney(-25.9, 'BRL'))).toBe('−R$ 25,90')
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

describe('parseMoney', () => {
  it.each([
    ['25,90', 25.9],
    ['25.90', 25.9],
    ['3.600,00', 3600],
    ['5.000', 5000],
    ['R$ 10', 10],
    ['899.9', 899.9],
    ['0,001', null],
    ['0', null],
    ['-5', null],
    ['abc', null],
    ['', null],
  ])('%s → %s', (input, esperado) => {
    expect(parseMoney(input)).toBe(esperado)
  })
})

describe('sinal do dinheiro', () => {
  it('negativo usa o sinal de menos de verdade (U+2212), nunca hífen', () => {
    expect(norm(formatMoney(-2982.77, 'BRL'))).toBe(`${MINUS}R$ 2.982,77`)
    expect(formatMoney(-1, 'BRL')).not.toContain('-')
    expect(norm(formatMoneyCompact(-12500, 'BRL'))).toBe(`${MINUS}R$ 12,5 mil`)
  })
  it('auto: só o negativo leva sinal', () => {
    expect(norm(formatSigned(50, 'BRL'))).toBe('R$ 50,00')
    expect(norm(formatSigned(-50, 'BRL'))).toBe(`${MINUS}R$ 50,00`)
  })
  it('always: entrada com +, saída com −, zero sem sinal', () => {
    expect(norm(formatSigned(6500, 'BRL', 'always'))).toBe('+R$ 6.500,00')
    expect(norm(formatSigned(-24.94, 'BRL', 'always'))).toBe(`${MINUS}R$ 24,94`)
    expect(norm(formatSigned(0, 'BRL', 'always'))).toBe('R$ 0,00')
    expect(norm(formatSigned(-8.4, 'EUR', 'always'))).toBe(`${MINUS}€ 8,40`)
  })
  it('never: sem sinal', () => {
    expect(norm(formatSigned(-50, 'BRL', 'never'))).toBe('R$ 50,00')
  })
  it('withSign funciona com valor já convertido/formatado', () => {
    expect(withSign('€ 10,00', -10, 'always')).toBe(`${MINUS}€ 10,00`)
    expect(withSign('€ 10,00', 10, 'always')).toBe('+€ 10,00')
  })
})
