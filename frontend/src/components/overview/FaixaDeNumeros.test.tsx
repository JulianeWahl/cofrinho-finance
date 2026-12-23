// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Summary } from '../../api/types'
import { resetValuesHiddenForTests, setValuesHidden } from '../../lib/privacy'
import { fakeMoney } from '../../test/money'
import { FaixaDeNumeros } from './FaixaDeNumeros'

const texto = (t: string) => (_: string, el: Element | null) => el?.tagName === 'SPAN' && el.textContent === t

const SUMMARY: Summary = {
  moeda: 'BRL',
  from: '2026-12-01',
  to: '2026-12-15',
  saldoAnterior: 1000,
  totalEntradas: 5000,
  totalSaidas: 3800,
  resultado: 1200,
  saldo: 2200,
}
const ok = { data: [], isPending: false, error: null }

describe('números do mês', () => {
  beforeEach(() => {
    localStorage.clear()
    resetValuesHiddenForTests()
  })
  afterEach(() => {
    cleanup()
    setValuesHidden(false)
  })

  const montar = (summary: Parameters<typeof FaixaDeNumeros>[0]['summary']) =>
    render(
      <FaixaDeNumeros
        summary={summary}
        cards={ok}
        installments={ok}
        subscriptions={ok}
        cartoes={[]}
        parcelas={undefined}
        assinaturas={undefined}
        money={fakeMoney()}
      />,
    )

  it('saldo, fluxo com sinal e cor, e entradas/saídas com ícone e texto', () => {
    montar({ data: SUMMARY, isPending: false, error: null })
    expect(screen.getByText(texto('R$\u00a02.200,00'))).toBeTruthy()
    const fluxo = screen.getByText(texto('+R$\u00a01.200,00'))
    expect(fluxo.className).toContain('text-positive')
    expect(screen.getByText('entrou')).toBeTruthy()
    expect(screen.getByText(texto('R$\u00a05.000,00'))).toBeTruthy()
    expect(screen.getByText('saiu')).toBeTruthy()
    expect(screen.getByText(texto('R$\u00a03.800,00'))).toBeTruthy()
    expect(screen.queryByText('Sem cartão')).toBeNull()
    expect(screen.getByText('Importe a fatura (OFX) ou cadastre seu cartão')).toBeTruthy()
  })

  it('fluxo negativo leva "−" (a cor nunca vem sozinha)', () => {
    montar({ data: { ...SUMMARY, resultado: -250 }, isPending: false, error: null })
    expect(screen.getByText(texto('−R$\u00a0250,00')).className).toContain('text-negative')
  })

  it('com "esconder valores" ligado, nenhum valor aparece', () => {
    setValuesHidden(true)
    montar({ data: SUMMARY, isPending: false, error: null })
    expect(screen.queryByText(texto('R$\u00a02.200,00'))).toBeNull()
    expect(screen.getAllByText('valor oculto').length).toBeGreaterThanOrEqual(5)
  })

  it('erro mostra "Tentar de novo", que busca de novo', () => {
    const refetch = vi.fn()
    montar({ data: undefined, isPending: false, error: new Error('Sem conexão com o servidor'), refetch })
    expect(screen.getByRole('alert').textContent).toContain('Sem conexão com o servidor')
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    })
    expect(refetch).toHaveBeenCalledTimes(1)
  })
})
