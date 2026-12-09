import { describe, expect, it } from 'vitest'

import { addMonths, dayLabel, daysInMonth, isoWeekday, monthLabel, monthRange, relativeDayLabel } from './month'

describe('month', () => {
  it('soma e subtrai meses atravessando o ano', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(addMonths('2026-03', -14)).toBe('2025-01')
  })

  it('intervalo do mês respeita fevereiro e bissextos', () => {
    expect(daysInMonth('2026-02')).toBe(28)
    expect(daysInMonth('2028-02')).toBe(29)
    expect(monthRange('2026-11')).toEqual({ from: '2026-11-01', to: '2026-11-30' })
  })

  it('rótulos em português', () => {
    const hoje = new Date(2026, 11, 6)
    expect(monthLabel('2026-03')).toBe('março de 2026')
    expect(dayLabel('2026-12-04', hoje)).toBe('sexta, 4 de dezembro')
    expect(dayLabel('2025-12-04', hoje)).toBe('quinta, 4 de dezembro de 2025')
    expect(relativeDayLabel('2026-12-06', hoje)).toBe('Hoje')
    expect(relativeDayLabel('2026-12-05', hoje)).toBe('Ontem')
    expect(relativeDayLabel('2026-12-01', hoje)).toBe('Terça, 1 de dezembro')
  })

  it('dia da semana ISO', () => {
    expect(isoWeekday('2026-12-07')).toBe(1) // segunda
    expect(isoWeekday('2026-12-06')).toBe(7) // domingo
  })
})
