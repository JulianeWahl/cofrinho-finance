// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { polyfillDom } from '../../test/dom'
import { TabPanel, Tabs } from './Tabs'

const ITENS = [
  { id: 'a', label: 'Visão geral', href: '#/panorama' },
  { id: 'b', label: 'Extrato', href: '#/panorama/extrato' },
  { id: 'c', label: 'Cartões', href: '#/panorama/cartoes' },
]

function renderAbas(active = 'b') {
  return render(
    <>
      <Tabs label="Panorama" panelId="painel" active={active} items={ITENS} />
      <TabPanel panelId="painel" active={active}>
        conteúdo
      </TabPanel>
    </>,
  )
}

describe('abas em cápsula (controle segmentado)', () => {
  beforeEach(polyfillDom)
  afterEach(cleanup)

  it('tablist com a aba ativa selecionada, focável e ligada à área', () => {
    renderAbas()
    expect(screen.getByRole('tablist', { name: 'Panorama' })).toBeTruthy()
    const ativa = screen.getByRole('tab', { name: 'Extrato' })
    expect(ativa.getAttribute('aria-selected')).toBe('true')
    expect(ativa.getAttribute('tabindex')).toBe('0')
    expect(ativa.getAttribute('href')).toBe('#/panorama/extrato')
    expect(screen.getByRole('tab', { name: 'Cartões' }).getAttribute('tabindex')).toBe('-1')
    expect(screen.getByRole('tabpanel').getAttribute('aria-labelledby')).toBe(ativa.id)
  })

  it('setas, Home e End movem o foco (ativação manual, sem navegar)', () => {
    renderAbas()
    const lista = screen.getByRole('tablist')
    screen.getByRole('tab', { name: 'Extrato' }).focus()
    fireEvent.keyDown(lista, { key: 'ArrowRight' })
    expect(document.activeElement?.textContent).toBe('Cartões')
    fireEvent.keyDown(lista, { key: 'ArrowRight' })
    expect(document.activeElement?.textContent).toBe('Visão geral')
    fireEvent.keyDown(lista, { key: 'End' })
    expect(document.activeElement?.textContent).toBe('Cartões')
    fireEvent.keyDown(lista, { key: 'Home' })
    expect(document.activeElement?.textContent).toBe('Visão geral')
    expect(window.location.hash).toBe('')
  })

  it('mantém a aba ativa à vista ao abrir', () => {
    const spy = vi.spyOn(Element.prototype, 'scrollIntoView')
    renderAbas('c')
    expect(spy.mock.contexts.some((el) => (el as Element).textContent === 'Cartões')).toBe(true)
    spy.mockRestore()
  })
})
