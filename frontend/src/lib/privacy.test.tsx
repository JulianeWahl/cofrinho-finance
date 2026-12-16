// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { HideValuesButton } from '../components/HideValuesButton'
import { Money } from '../components/ui'
import { formatMoney, formatMoneyCompact, formatSigned, maskMoneyInText, withSign } from './money'
import { resetValuesHiddenForTests, setValuesHidden, valuesHidden } from './privacy'

/** Acha o elemento cujo texto é exatamente este (com o espaço fixo do Intl). */
const valor = (texto: string) => (_: string, el: Element | null) => el?.tagName === 'SPAN' && el.textContent === texto

describe('esconder valores', () => {
  beforeEach(() => {
    localStorage.clear()
    resetValuesHiddenForTests()
  })
  afterEach(() => {
    cleanup()
    setValuesHidden(false)
  })

  it('mascara todo formatMoney, sem sinal, mantendo o símbolo da moeda', () => {
    setValuesHidden(true)
    expect(formatMoney(1234.5, 'BRL')).toBe('R$ ••••')
    expect(formatMoney(-20, 'EUR')).toBe('€ ••••')
    expect(formatMoneyCompact(12500, 'BRL')).toBe('R$ ••••')
    expect(formatSigned(-25.9, 'BRL', 'always')).toBe('R$ ••••')
    expect(withSign('R$ ••••', -1, 'always')).toBe('R$ ••••')
    setValuesHidden(false)
    expect(formatMoney(1234.5, 'BRL')).toBe('R$ 1.234,50')
  })

  it('esconde valores dentro de textos prontos do servidor', () => {
    const t = 'Sobraram R$ 4.465,47 em dezembro; Wise tem € 820,00 e −R$ 12 mil de dívida (58%).'
    expect(maskMoneyInText(t)).toBe(t)
    setValuesHidden(true)
    expect(maskMoneyInText(t)).toBe('Sobraram R$ •••• em dezembro; Wise tem € •••• e R$ •••• de dívida (58%).')
  })

  it('botão com aria-pressed esconde o <Money> na hora e fica salvo', () => {
    render(
      <>
        <HideValuesButton />
        <Money value={-25.9} currency="BRL" tone />
      </>,
    )
    const botao = screen.getByRole('button', { name: /Esconder valores/ })
    expect(botao.getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByText(valor('−R$ 25,90'))).toBeTruthy()

    act(() => {
      fireEvent.click(botao)
    })
    expect(botao.getAttribute('aria-pressed')).toBe('true')
    expect(screen.queryByText(valor('−R$ 25,90'))).toBeNull()
    expect(screen.getByText('valor oculto')).toBeTruthy()
    expect(localStorage.getItem('cf.valores.ocultos')).toBe('1')

    // abrir o app de novo: continua escondido
    resetValuesHiddenForTests()
    expect(valuesHidden()).toBe(true)
  })
})
