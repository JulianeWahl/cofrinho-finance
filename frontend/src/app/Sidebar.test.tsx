// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { polyfillDom, renderWithProviders } from '../test/dom'
import { AppShell } from './AppShell'
import { ConnectAccountProvider } from './connect/ConnectAccount'
import { ScopeProvider } from './scope'
import { SIDEBAR_KEY } from './useSidebar'

vi.mock('../api/client', async (original) => ({
  ...(await original<typeof import('../api/client')>()),
  api: vi.fn(async (path: string) => {
    if (path === '/auth/me') return { id: 1, nome: 'Ana Demo', email: 'demo@cofrinho.local' }
    if (path === '/accounts') return []
    if (path === '/open-finance') return { configurado: false, includeSandbox: false, conexoes: [] }
    return null
  }),
}))

function renderShell() {
  return renderWithProviders(
    <ScopeProvider>
      <ConnectAccountProvider>
        <AppShell>
          <p>conteúdo</p>
        </AppShell>
      </ConnectAccountProvider>
    </ScopeProvider>,
  )
}

const menu = () => screen.getByRole('complementary')

describe('menu lateral recolhível', () => {
  beforeEach(() => {
    polyfillDom()
    localStorage.clear()
    window.location.hash = '#/panorama'
  })
  afterEach(cleanup)

  it('botão com aria-expanded e aria-controls apontando para o menu', () => {
    renderShell()
    const botao = within(menu()).getByRole('button', { name: 'Menu lateral' })
    expect(botao).toHaveProperty('ariaExpanded', 'true')
    const alvo = document.getElementById(botao.getAttribute('aria-controls')!)
    expect(alvo?.tagName).toBe('NAV')
    // aberto: ícone + nome
    expect(within(alvo!).getByRole('link', { name: /Panorama/ }).textContent).toContain('Panorama')
    expect(within(alvo!).getByRole('link', { name: 'Potes' }).textContent).toContain('Potes')
  })

  it('recolhe no clique, lembra no localStorage e os ícones ganham nome acessível', () => {
    renderShell()
    fireEvent.click(within(menu()).getByRole('button', { name: 'Menu lateral' }))
    const botao = within(menu()).getByRole('button', { name: 'Menu lateral' })
    expect(botao).toHaveProperty('ariaExpanded', 'false')
    expect(localStorage.getItem(SIDEBAR_KEY)).toBe('true')
    const link = within(menu()).getByRole('link', { name: 'Potes' })
    expect(link.textContent).toBe('')
    expect(within(menu()).getByRole('link', { name: 'Panorama' }).getAttribute('aria-current')).toBe('page')
  })

  it('Ctrl+B alterna; volta recolhido ao abrir de novo o app', () => {
    const { unmount } = renderShell()
    act(() => {
      fireEvent.keyDown(window, { key: 'b', ctrlKey: true })
    })
    expect(within(menu()).getByRole('button', { name: 'Menu lateral' })).toHaveProperty('ariaExpanded', 'false')
    unmount()
    renderShell()
    expect(within(menu()).getByRole('button', { name: 'Menu lateral' })).toHaveProperty('ariaExpanded', 'false')
    act(() => {
      fireEvent.keyDown(window, { key: 'B', metaKey: true })
    })
    expect(within(menu()).getByRole('button', { name: 'Menu lateral' })).toHaveProperty('ariaExpanded', 'true')
  })

  it('recolhido, o gatinho abre o menu', () => {
    renderShell()
    fireEvent.click(within(menu()).getByRole('button', { name: 'Menu lateral' }))
    const gato = within(menu()).getByRole('button', { name: 'Abrir menu' })
    expect(gato.getAttribute('aria-controls')).toBe(within(menu()).getByRole('button', { name: 'Menu lateral' }).getAttribute('aria-controls'))
    fireEvent.click(gato)
    expect(within(menu()).getByRole('button', { name: 'Menu lateral' })).toHaveProperty('ariaExpanded', 'true')
    expect(within(menu()).queryByRole('button', { name: 'Abrir menu' })).toBeNull()
  })

  it('rodapé enxuto: sem patrimônio, sem "esconder valores" e sem status quando não há o que fazer', async () => {
    renderShell()
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Esconder valores' })).toHaveLength(1))
    // o olhinho mora na barra do topo, não no menu
    expect(within(menu()).queryByRole('button', { name: 'Esconder valores' })).toBeNull()
    expect(within(menu()).queryByText(/Nenhum banco conectado|Soma das contas/)).toBeNull()
    expect(within(menu()).queryByText(/precisa reconectar/)).toBeNull()
  })
})

describe('endereço que não existe', () => {
  beforeEach(() => {
    polyfillDom()
    localStorage.clear()
    window.location.hash = '#/endereco-que-nao-existe'
  })
  afterEach(() => {
    cleanup()
    window.location.hash = '#/panorama'
  })

  it('nada fica selecionado no menu, na barra de baixo nem nas abas', () => {
    renderShell()
    expect(document.querySelectorAll('[aria-current]')).toHaveLength(0)
    expect(screen.queryByRole('tab', { selected: true })).toBeNull()
  })
})
