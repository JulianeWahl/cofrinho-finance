// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Heatmap } from '../../api/types'
import { fakeMoney } from '../../test/money'
import { SpendingCalendar } from './SpendingCalendar'

const HEATMAP: Heatmap = {
  moeda: 'BRL',
  from: '2026-12-01',
  to: '2026-12-15',
  total: 600,
  mediaDiaria: 40,
  maiorGasto: { data: '2026-12-10', total: 300, quantidade: 2 },
  diasDaSemana: [1, 2, 3, 4, 5, 6, 7].map((d) => ({ diaSemana: d, nome: '', total: d === 4 ? 300 : 50, quantidade: 1, percentual: 10 })),
  dias: [
    { data: '2026-12-03', total: 100, quantidade: 1 },
    { data: '2026-12-10', total: 300, quantidade: 2 },
    { data: '2026-12-15', total: 200, quantidade: 3 },
  ],
}

const dia = (iso: string) => document.querySelector<HTMLButtonElement>(`[data-dia="${iso}"]`)!

describe('calendário de gastos', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 15, 12))
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  const montar = () =>
    render(<SpendingCalendar mes="2026-12" money={fakeMoney()} query={{ data: HEATMAP, isPending: false, error: null }} />)

  it('é uma lista com um dia só no Tab (o mais caro) e "hoje" no nome', () => {
    montar()
    expect(screen.getByRole('list', { name: /Gastos por dia/ })).toBeTruthy()
    expect(dia('2026-12-10').tabIndex).toBe(0)
    expect(dia('2026-12-03').tabIndex).toBe(-1)
    expect(dia('2026-12-15').getAttribute('aria-label')).toMatch(/^Hoje, /)
    expect(dia('2026-12-15').getAttribute('aria-current')).toBe('date')
    expect(dia('2026-12-16').disabled).toBe(true)
  })

  it('anda com as setas: → um dia, ↑ uma semana, End para hoje (não vai para o futuro)', () => {
    montar()
    act(() => dia('2026-12-10').focus())
    act(() => {
      fireEvent.keyDown(dia('2026-12-10'), { key: 'ArrowRight' })
    })
    expect(document.activeElement).toBe(dia('2026-12-11'))
    act(() => {
      fireEvent.keyDown(dia('2026-12-11'), { key: 'ArrowUp' })
    })
    expect(document.activeElement).toBe(dia('2026-12-04'))
    act(() => {
      fireEvent.keyDown(dia('2026-12-04'), { key: 'End' })
    })
    expect(document.activeElement).toBe(dia('2026-12-15'))
    act(() => {
      fireEvent.keyDown(dia('2026-12-15'), { key: 'ArrowDown' })
    })
    expect(document.activeElement).toBe(dia('2026-12-15'))
    expect(dia('2026-12-15').tabIndex).toBe(0)
    expect(screen.getByText('Dia selecionado · hoje')).toBeTruthy()
  })
})
