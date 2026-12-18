// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { resetValuesHiddenForTests, setValuesHidden } from '../../lib/privacy'
import { ChartTable } from './ChartTable'
import { ChartTooltip } from './ChartTooltip'

const texto = (t: string) => (_: string, el: Element | null) => el?.tagName === 'SPAN' && el.textContent === t

describe('dica dos gráficos', () => {
  beforeEach(() => {
    localStorage.clear()
    resetValuesHiddenForTests()
  })
  afterEach(() => {
    cleanup()
    setValuesHidden(false)
  })

  const linhas = [
    { key: 'e', label: 'Entradas', value: 5200, swatch: 'income' as const, sign: 'always' as const },
    { key: 's', label: 'Saídas', value: -3100.5, swatch: 'expense' as const, sign: 'always' as const },
    { key: 'r', label: 'Resultado', value: 2099.5, tone: true },
  ]

  it('mostra moeda e sinal (+ entrada, − saída), com cor só junto do sinal', () => {
    render(<ChartTooltip title="nov/26" currency="BRL" rows={linhas} />)
    expect(screen.getByText('nov/26')).toBeTruthy()
    expect(screen.getByText(texto('+R$\u00a05.200,00'))).toBeTruthy()
    expect(screen.getByText(texto('−R$\u00a03.100,50'))).toBeTruthy()
    const resultado = screen.getByText(texto('+R$\u00a02.099,50'))
    expect(resultado.className).toContain('text-positive')
  })

  it('em euro usa o símbolo do euro', () => {
    render(<ChartTooltip title="dez/26" currency="EUR" rows={[linhas[0]]} />)
    expect(screen.getByText(texto('+€\u00a05.200,00'))).toBeTruthy()
  })

  it('com "esconder valores" ligado não mostra número nem sinal', () => {
    setValuesHidden(true)
    const { container } = render(<ChartTooltip title="nov/26" currency="BRL" rows={linhas} />)
    const valores = container.querySelector('dl')!.textContent
    expect(valores).not.toMatch(/\d/)
    expect(valores).not.toMatch(/[+−]/)
    expect(screen.getAllByText('valor oculto')).toHaveLength(3)
  })
})

describe('ver como tabela', () => {
  afterEach(cleanup)

  it('vem fechada e abre com os dados do gráfico', () => {
    const { container } = render(
      <ChartTable
        caption="Entradas por mês"
        columns={[
          { key: 'mes', label: 'Mês' },
          { key: 'v', label: 'Entradas', numeric: true },
        ]}
        rows={[
          { key: '1', cells: { mes: 'out/26', v: 'R$ 10,00' } },
          { key: '2', cells: { mes: 'nov/26', v: 'R$ 20,00' } },
        ]}
      />,
    )
    const details = container.querySelector('details')!
    expect(details.open).toBe(false)
    act(() => {
      fireEvent.click(screen.getByText('Ver como tabela'))
    })
    details.open = true // o jsdom não alterna <details> no clique
    const tabela = screen.getByRole('table', { name: 'Entradas por mês' })
    expect(tabela).toBeTruthy()
    expect(screen.getByRole('rowheader', { name: 'nov/26' })).toBeTruthy()
    expect(screen.getAllByRole('columnheader').map((c) => c.textContent)).toEqual(['Mês', 'Entradas'])
  })
})
