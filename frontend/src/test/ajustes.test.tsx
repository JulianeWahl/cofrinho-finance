// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { MonthNav } from '../components/MonthNav'
import { CopyButton } from '../pages/BotPage'
import { polyfillDom } from './dom'

beforeEach(() => {
  polyfillDom()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'], now: new Date('2026-12-16T12:00:00') })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

function Mes({ inicial = '2026-10' }: { inicial?: string }) {
  const [m, setM] = useState(inicial)
  return (
    <>
      <MonthNav value={m} onChange={setM} />
      <output data-testid="mes">{m}</output>
    </>
  )
}

describe('seletor de mês', () => {
  it('clicar no nome abre a grade: mês atual marcado, futuros desabilitados', () => {
    render(<Mes />)
    const botao = screen.getByRole('button', { name: /Outubro de 2026\. Escolher outro mês/ })
    expect(botao.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(botao)
    expect(screen.getByRole('dialog', { name: 'Escolher o mês' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Outubro de 2026' }).getAttribute('aria-pressed')).toBe('true')
    const atual = screen.getByRole('button', { name: 'Dezembro de 2026 (mês atual)' })
    expect(atual.getAttribute('aria-current')).toBe('date')
    // dezembro é o atual: nada no futuro neste ano; o próximo ano fica bloqueado
    expect(screen.getByRole('button', { name: /Próximo ano/ })).toHaveProperty('disabled', true)
  })

  it('setas trocam o ano, escolher fecha e devolve o foco; Esc fecha', () => {
    render(<Mes />)
    const botao = screen.getByRole('button', { name: /Escolher outro mês/ })
    act(() => {
      botao.focus()
      fireEvent.click(botao)
    })
    fireEvent.click(screen.getByRole('button', { name: /Ano anterior, 2025/ }))
    expect(screen.getByRole('group', { name: 'Meses de 2025' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Dezembro de 2025' })).toHaveProperty('disabled', false)
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Março de 2025' }))
    })
    expect(screen.getByTestId('mes').textContent).toBe('2025-03')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /Março de 2025\. Escolher outro mês/ }))

    act(() => fireEvent.click(screen.getByRole('button', { name: /Escolher outro mês/ })))
    act(() => {
      fireEvent.keyDown(document, { key: 'Escape' })
    })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('no ano atual, os meses que ainda não chegaram ficam desabilitados', () => {
    vi.setSystemTime(new Date('2026-06-10T12:00:00'))
    render(<Mes inicial="2026-05" />)
    fireEvent.click(screen.getByRole('button', { name: /Escolher outro mês/ }))
    expect(screen.getByRole('button', { name: 'Julho de 2026' })).toHaveProperty('disabled', true)
    expect(screen.getByRole('button', { name: 'Junho de 2026 (mês atual)' })).toHaveProperty('disabled', false)
  })
})

describe('copiar comando do bot', () => {
  it('copia, mostra "Copiado" e anuncia; volta depois de 2 s', async () => {
    const writeText = vi.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    render(<CopyButton texto="/resumo [mês]" />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copiar /resumo [mês]' }))
    })
    expect(writeText).toHaveBeenCalledWith('/resumo [mês]')
    expect(screen.getByRole('button', { name: 'Copiado: /resumo [mês]' })).toBeTruthy()
    expect(document.querySelector('[aria-live="polite"]')?.textContent).toBe('Copiado')
    act(() => {
      vi.advanceTimersByTime(2000)
    })
    expect(screen.getByRole('button', { name: 'Copiar /resumo [mês]' })).toBeTruthy()
  })
})
