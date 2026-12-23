// @vitest-environment jsdom
/**
 * Etapa 21d: "Entrar com Google" (o token vai para o backend conferir), o aviso claro quando
 * o Google recusa por estar em teste, e o tour de 4 passos (com o /vincular do Telegram).
 */
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { tokenStore } from '../api/client'
import { ConnectAccountProvider } from '../app/connect/ConnectAccount'
import { ScopeProvider } from '../app/scope'
import { BotaoGoogle } from '../components/auth/BotaoGoogle'
import { TourBoasVindas } from '../components/tour/TourBoasVindas'
import { polyfillDom, renderWithProviders } from './dom'

let chamadas: { path: string; method: string; body: unknown }[]
let respostaGoogle: () => unknown

vi.mock('../api/client', async (original) => ({
  ...(await original<typeof import('../api/client')>()),
  api: vi.fn(async (path: string, opts?: { method?: string; body?: unknown }) => {
    chamadas.push({ path, method: opts?.method ?? 'GET', body: opts?.body })
    if (path === '/auth/google') return respostaGoogle()
    if (path === '/bot') return { usuario: 'cofrinho_demo_bot', link: null, vinculado: false }
    if (path === '/accounts') return []
    if (path === '/open-finance') return { configurado: false, includeSandbox: false, conexoes: [] }
    return {}
  }),
}))

let callback: ((r: { credential?: string }) => void) | null
const renderButton = vi.fn((el: HTMLElement, _opcoes: Record<string, unknown>) => {
  const b = document.createElement('button')
  b.textContent = 'Fazer login com o Google'
  el.appendChild(b)
  void _opcoes
})

async function semViolacoes() {
  const r = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } })
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 80)).join(' | ')}`)).toEqual([])
}

beforeEach(() => {
  polyfillDom()
  localStorage.clear()
  tokenStore.set(null)
  chamadas = []
  callback = null
  renderButton.mockClear()
  respostaGoogle = () => ({
    token: 'jwt-da-ana', tipo: 'Bearer', expiresAt: '2099-01-01T00:00:00Z',
    owner: { id: 6, nome: 'Ana Demo', email: 'ana.demo@exemplo.com', admin: false, papel: 'USER', temSenha: false, google: true, tourVisto: false, avatar: 5 },
  })
  window.google = {
    accounts: {
      id: {
        initialize: (o) => {
          callback = o.callback
        },
        renderButton,
        disableAutoSelect: () => {},
      },
    },
  }
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('Entrar com Google', () => {
  it('mostra o botão oficial e manda o token ao backend, que abre a sessão', async () => {
    renderWithProviders(<main><BotaoGoogle clientId="teste.apps.googleusercontent.com" texto="signin_with" convite="tok-1" /></main>)
    expect(await screen.findByRole('button', { name: 'Fazer login com o Google' })).toBeTruthy()
    expect(renderButton.mock.calls[0][1]).toMatchObject({ text: 'signin_with', locale: 'pt-BR', shape: 'pill' })
    await act(async () => callback!({ credential: 'token-do-google' }))
    await waitFor(() => expect(tokenStore.get()).toBe('jwt-da-ana'))
    expect(chamadas.find((c) => c.path === '/auth/google')).toEqual({
      path: '/auth/google', method: 'POST', body: { credencial: 'token-do-google', convite: 'tok-1' },
    })
    await semViolacoes()
  })

  it('recusa do backend aparece como erro claro', async () => {
    respostaGoogle = () => {
      throw new Error('Este e-mail não tem conta neste cofrinho.')
    }
    renderWithProviders(<main><BotaoGoogle clientId="x" texto="signin_with" /></main>)
    await screen.findByRole('button', { name: 'Fazer login com o Google' })
    await act(async () => callback!({ credential: 't' }))
    expect(await screen.findByText('Este e-mail não tem conta neste cofrinho.')).toBeTruthy()
    expect(tokenStore.get()).toBeNull()
  })

  it('a janelinha do Google fecha sem token (app em teste): "A entrada com Google ainda está em teste"', async () => {
    renderWithProviders(<main><BotaoGoogle clientId="x" texto="signin_with" /></main>)
    const botao = await screen.findByRole('button', { name: 'Fazer login com o Google' })
    vi.useFakeTimers()
    fireEvent.pointerEnter(botao.parentElement!.parentElement!)
    fireEvent.blur(window)
    fireEvent.focus(window)
    act(() => vi.advanceTimersByTime(1600))
    expect(screen.getByRole('alert').textContent).toMatch(/A entrada com Google ainda está em teste/)
    // sem ter aberto a janelinha (ponteiro fora do botão), trocar de janela não avisa nada
    cleanup()
    renderWithProviders(<main><BotaoGoogle clientId="x" texto="signin_with" /></main>)
    await act(async () => {})
    fireEvent.blur(window)
    fireEvent.focus(window)
    act(() => vi.advanceTimersByTime(1600))
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('Tour de boas-vindas', () => {
  function abrir() {
    return renderWithProviders(
      <ScopeProvider>
        <ConnectAccountProvider>
          <TourBoasVindas nome="Ana" />
        </ConnectAccountProvider>
      </ScopeProvider>,
    )
  }

  it('4 passos, com teclado e leitor de tela; o último ensina o /vincular', async () => {
    abrir()
    const d = await screen.findByRole('dialog', { name: 'Boas-vindas, Ana!' })
    expect(within(d).getByText('Passo 1 de 4')).toBeTruthy()
    await semViolacoes()
    fireEvent.click(within(d).getByRole('button', { name: 'Próximo' }))
    expect(screen.getByRole('dialog', { name: 'Panorama, uma moeda por vez' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }))
    expect(screen.getByRole('dialog', { name: 'Patrimônio e Potes' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(screen.getByRole('dialog', { name: 'Panorama, uma moeda por vez' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }))
    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }))
    const bot = screen.getByRole('dialog', { name: 'Lance pelo Telegram' })
    expect(within(bot).getByText('Passo 4 de 4')).toBeTruthy()
    expect(bot.textContent).toContain('/vincular')
    await waitFor(() => expect(bot.textContent).toContain('@cofrinho_demo_bot'))
    await semViolacoes()
    fireEvent.click(within(bot).getByRole('button', { name: 'Começar' }))
    await waitFor(() => expect(chamadas.some((c) => c.path === '/auth/me/tour' && c.method === 'PUT')).toBe(true))
  })

  it('"Pular o tour" fecha e guarda no servidor', async () => {
    abrir()
    fireEvent.click(await screen.findByRole('button', { name: 'Pular o tour' }))
    await waitFor(() => expect(chamadas.some((c) => c.path === '/auth/me/tour' && c.method === 'PUT')).toBe(true))
  })
})
