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
    // andar com as setas não escolhe: o painel continua no dia mais caro
    expect(painel()).toContain('Dia mais caro')
    // Enter/Espaço num botão viram clique: aí sim escolhe
    act(() => {
      fireEvent.click(dia('2026-12-15'))
    })
    expect(painel()).toContain('Dia selecionado · hoje')
  })

  const painel = () => document.querySelector('[aria-live="polite"]')!.textContent ?? ''
  const comAnel = () => [...document.querySelectorAll('[data-dia]')].filter((b) => /(^| )ring-text( |$)/.test(b.className))
  /**
   * O mouse atravessando o quadrado: confere o painel e o anel EM CIMA do dia e
   * DEPOIS de sair dele (o espaço entre um quadrado e outro).
   */
  const passar = (iso: string, esperado: { painel: string; anel: string | null }) => {
    const b = dia(iso)
    const conferir = () => {
      expect(painel()).toContain(esperado.painel)
      expect(comAnel().map((x) => x.getAttribute('data-dia'))).toEqual(esperado.anel ? [esperado.anel] : [])
    }
    fireEvent.mouseOver(b)
    fireEvent.mouseEnter(b)
    fireEvent.mouseMove(b)
    conferir()
    fireEvent.mouseLeave(b)
    fireEvent.mouseOut(b)
    conferir()
  }

  it('passar o mouse por vários dias seguidos não muda o dia escolhido nem volta para o dia 1', () => {
    montar()
    // nada escolhido: o painel mostra o dia mais caro, e nenhum dia tem o anel de seleção
    for (const iso of ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-15'])
      passar(iso, { painel: '10 de dezembro', anel: null })
    expect(painel()).toContain('Dia mais caro')
    expect(document.querySelectorAll('[aria-pressed="true"]')).toHaveLength(0)

    act(() => {
      fireEvent.click(dia('2026-12-03'))
    })
    for (const iso of ['2026-12-14', '2026-12-15', '2026-12-01', '2026-12-02', '2026-12-10'])
      passar(iso, { painel: '3 de dezembro', anel: '2026-12-03' })
    expect(dia('2026-12-03').getAttribute('aria-pressed')).toBe('true')
    expect(dia('2026-12-01').getAttribute('aria-pressed')).toBe('false')
    expect(painel()).toContain('Dia selecionado')
    expect(painel()).toContain('3 de dezembro')
    expect(dia('2026-12-01').className).not.toContain('ring-text')
  })

  it('Esc volta para o dia mais caro; o mais caro tem marca própria e o plural é de verdade', () => {
    montar()
    expect(dia('2026-12-10').getAttribute('aria-label')).toContain('(dia mais caro)')
    expect(dia('2026-12-10').querySelector('span[aria-hidden]')).toBeTruthy()
    expect(dia('2026-12-10').getAttribute('aria-pressed')).toBe('false')
    expect(dia('2026-12-10').getAttribute('aria-label')).toContain('em 2 gastos')
    expect(dia('2026-12-03').getAttribute('aria-label')).toContain('em 1 gasto')
    expect(painel()).toContain('2 gastos')
    expect(document.body.textContent).not.toContain('gasto(s)')

    act(() => {
      fireEvent.click(dia('2026-12-15'))
    })
    expect(painel()).toContain('3 gastos')
    act(() => {
      fireEvent.keyDown(dia('2026-12-15'), { key: 'Escape' })
    })
    expect(painel()).toContain('Dia mais caro')
    expect(document.querySelectorAll('[aria-pressed="true"]')).toHaveLength(0)
  })
})
