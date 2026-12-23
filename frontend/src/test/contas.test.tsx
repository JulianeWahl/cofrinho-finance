// @vitest-environment jsdom
/**
 * Etapa 18d: telas de conta. Entrar, criar conta pelo convite, confirmar o e-mail com
 * as 6 caixinhas, esqueci a senha, trocar a senha, convites (só admin) e vincular o bot.
 * O "servidor" é um mock de api() que responde como o backend.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import axe from 'axe-core'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError, tokenStore } from '../api/client'
import { AuthProvider } from '../auth/AuthContext'
import { ToastProvider } from '../components/ui'
import { BotPage } from '../pages/BotPage'
import { ConfigPage } from '../pages/ConfigPage'
import { LoginPage } from '../pages/LoginPage'
import { polyfillDom } from './dom'

type Chamada = { path: string; method: string; body: Record<string, unknown> }
let chamadas: Chamada[]
let responder: (c: Chamada) => unknown

vi.mock('../api/client', async (original) => ({
  ...(await original<typeof import('../api/client')>()),
  api: vi.fn(async (path: string, opts?: { method?: string; body?: unknown }) => {
    const c = { path, method: opts?.method ?? 'GET', body: (opts?.body ?? {}) as Record<string, unknown> }
    chamadas.push(c)
    return structuredClone(await responder(c))
  }),
}))

const LOGIN = {
  token: 'token-novo',
  tokenType: 'Bearer',
  expiresAt: '2099-01-01T00:00:00Z',
  owner: { id: 2, nome: 'Bia', email: 'bia@exemplo.com', admin: false },
}

function abrir(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <AuthProvider>{ui}</AuthProvider>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

async function semViolacoes() {
  const r = await axe.run(document.body, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    rules: { 'color-contrast': { enabled: false } },
  })
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 100)).join(' | ')}`)).toEqual([])
}

function digitar(label: string | RegExp, valor: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value: valor } })
}

beforeEach(() => {
  polyfillDom()
  localStorage.clear()
  tokenStore.set(null)
  chamadas = []
  window.history.replaceState(null, '', '/')
})
afterEach(cleanup)

// ------------------------------------------------------------------ sem login

describe('entrar', () => {
  it('e-mail não confirmado leva às 6 caixinhas; colar o código entra', async () => {
    responder = ({ path, body }) => {
      if (path === '/auth/cadastro') return { modo: 'CONVITE' }
      if (path === '/auth/login') throw new ApiError(403, 'Falta confirmar o seu e-mail. Enviamos um código de 6 dígitos para ele.', 'EMAIL_NAO_CONFIRMADO')
      if (path === '/auth/confirmar-email' && body.codigo === '246119') return LOGIN
      throw new ApiError(422, 'Código inválido ou vencido.')
    }
    abrir(<LoginPage />)
    expect(await screen.findByText(/peça um convite/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Criar conta' })).toBeNull()

    digitar('E-mail', 'bia@exemplo.com')
    digitar('Senha', 'uma senha boa')
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('heading', { name: 'Confirme seu e-mail' })).toBeTruthy()
    expect(screen.getByText(/Falta confirmar o seu e-mail/)).toBeTruthy()
    await semViolacoes()

    fireEvent.paste(screen.getByLabelText('Dígito 3 de 6'), { clipboardData: { getData: () => ' 246 119 ' } })
    await waitFor(() => expect(tokenStore.get()).toBe('token-novo'))
    expect(chamadas.find((c) => c.path === '/auth/confirmar-email')?.body).toEqual({ email: 'bia@exemplo.com', codigo: '246119' })
  })

  it('cadastro aberto mostra "Criar conta"; fechado não', async () => {
    responder = () => ({ modo: 'ABERTO' })
    abrir(<LoginPage />)
    expect(await screen.findByRole('button', { name: 'Criar conta' })).toBeTruthy()
  })
})

describe('criar conta pelo link de convite', () => {
  it('confere o convite, barra senha fraca na hora e manda para a confirmação', async () => {
    window.history.replaceState(null, '', '/cadastro?convite=abc123')
    responder = ({ path }) => {
      if (path === '/auth/cadastro' ) return chamadas.some((c) => c.method === 'POST') ? { mensagem: 'Se este e-mail puder ser usado, enviamos para ele um código de 6 dígitos.' } : { modo: 'CONVITE' }
      if (path === '/convites/abc123') return { email: 'carla@exemplo.com' }
      throw new Error(path)
    }
    abrir(<LoginPage />)
    expect(await screen.findByText('Convite aceito. É só preencher.')).toBeTruthy()
    const email = screen.getByLabelText(/E-mail/) as HTMLInputElement
    expect(email.value).toBe('carla@exemplo.com')
    expect(email.readOnly).toBe(true)
    await semViolacoes()

    digitar(/Seu nome/, 'Carla')
    digitar(/^Senha$/, '12345678')
    expect(screen.getByText('Fácil de adivinhar')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))
    expect(await screen.findByText('Evite senhas comuns e o seu e-mail.', { selector: '[role=alert] *, [role=alert]' })).toBeTruthy()
    expect(chamadas.some((c) => c.method === 'POST')).toBe(false)

    digitar(/^Senha$/, 'meu gato ama sardinha')
    expect(screen.getByText('Forte')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))
    expect(await screen.findByRole('heading', { name: 'Confirme seu e-mail' })).toBeTruthy()
    expect(chamadas.find((c) => c.method === 'POST')?.body).toEqual({
      nome: 'Carla',
      email: 'carla@exemplo.com',
      senha: 'meu gato ama sardinha',
      convite: 'abc123',
    })
    expect(window.location.pathname).toBe('/')
  })

  it('convite que não vale mais explica e volta ao Entrar', async () => {
    window.history.replaceState(null, '', '/cadastro?convite=velho')
    responder = ({ path }) => {
      if (path === '/auth/cadastro') return { modo: 'CONVITE' }
      throw new ApiError(404, 'Este convite não vale mais. Peça um novo a quem te convidou.')
    }
    abrir(<LoginPage />)
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Este convite não vale mais. Peça um novo a quem te convidou.')
    fireEvent.click(screen.getByRole('button', { name: /Voltar para o Entrar/ }))
    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeTruthy()
  })
})

describe('esqueci a senha', () => {
  it('manda o código, salva a senha nova e volta ao Entrar com o e-mail preenchido', async () => {
    responder = ({ path }) => {
      if (path === '/auth/cadastro') return { modo: 'CONVITE' }
      if (path === '/auth/esqueci-senha') return { mensagem: 'Se o e-mail estiver cadastrado, enviamos para ele um código de 6 dígitos.' }
      if (path === '/auth/redefinir-senha') return { mensagem: 'Senha nova salva. Entre com ela.' }
      throw new Error(path)
    }
    abrir(<LoginPage />)
    digitar('E-mail', 'bia@exemplo.com')
    fireEvent.click(screen.getByRole('button', { name: 'Esqueceu a senha?' }))
    expect((screen.getByLabelText('E-mail da sua conta') as HTMLInputElement).value).toBe('bia@exemplo.com')
    fireEvent.click(screen.getByRole('button', { name: 'Enviar código' }))

    expect(await screen.findByRole('heading', { name: 'Senha nova' })).toBeTruthy()
    expect(screen.getByText(/Dá para pedir outro em/)).toBeTruthy()
    await semViolacoes()
    for (let i = 1; i <= 6; i++) digitar(`Dígito ${i} de 6`, String(i))
    digitar('Senha nova', 'meu gato ama sardinha')
    fireEvent.click(screen.getByRole('button', { name: 'Salvar senha nova' }))

    expect(await screen.findByText('Senha nova salva. Entre com ela.')).toBeTruthy()
    expect((screen.getByLabelText('E-mail') as HTMLInputElement).value).toBe('bia@exemplo.com')
    expect(chamadas.find((c) => c.path === '/auth/redefinir-senha')?.body).toEqual({
      email: 'bia@exemplo.com',
      codigo: '123456',
      senha: 'meu gato ama sardinha',
    })
  })

  it('a contagem libera o reenvio depois de 60 s', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      responder = ({ path }) =>
        path === '/auth/cadastro' ? { modo: 'CONVITE' } : { mensagem: 'Se o e-mail estiver cadastrado, enviamos para ele um código de 6 dígitos.' }
      abrir(<LoginPage />)
      fireEvent.click(screen.getByRole('button', { name: 'Esqueceu a senha?' }))
      digitar('E-mail da sua conta', 'bia@exemplo.com')
      fireEvent.click(screen.getByRole('button', { name: 'Enviar código' }))
      await screen.findByRole('heading', { name: 'Senha nova' })
      expect(screen.queryByRole('button', { name: 'reenvie o código' })).toBeNull()
      for (let s = 0; s < 61; s++) await act(() => vi.advanceTimersByTimeAsync(1000))
      fireEvent.click(screen.getByRole('button', { name: 'reenvie o código' }))
      await waitFor(() => expect(chamadas.filter((c) => c.path === '/auth/esqueci-senha')).toHaveLength(2))
    } finally {
      vi.useRealTimers()
    }
  })
})

// ------------------------------------------------------------------ com login

describe('configurações da conta', () => {
  beforeEach(() => tokenStore.set('token-de-teste'))

  it('trocar a senha mostra quantos aparelhos saíram', async () => {
    window.location.hash = '#/config?secao=perfil'
    responder = ({ path }) => {
      if (path === '/auth/me') return LOGIN.owner
      if (path === '/auth/senha') return { mensagem: 'Senha trocada. O outro aparelho conectado foi desconectado.' }
      return []
    }
    abrir(<ConfigPage />)
    expect(await screen.findByRole('heading', { name: 'Senha' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Convites' })).toBeNull() // não é admin
    digitar('Senha atual', 'senha antiga 1')
    digitar('Senha nova', 'meu gato ama sardinha')
    fireEvent.click(screen.getByRole('button', { name: 'Trocar senha' }))
    expect(await screen.findByText('Senha trocada. O outro aparelho conectado foi desconectado.')).toBeTruthy()
    expect((screen.getByLabelText('Senha atual') as HTMLInputElement).value).toBe('')
    await semViolacoes()
  })

  it('admin gera convite e vê o link para copiar', async () => {
    window.location.hash = '#/config?secao=convites'
    let lista: unknown[] = []
    responder = ({ path, method }) => {
      if (path === '/auth/me') return { ...LOGIN.owner, admin: true }
      if (path === '/admin/convites' && method === 'POST') {
        lista = [{ id: 1, email: null, situacao: 'PENDENTE', criadoEm: '2026-12-18T12:00:00Z', expiraEm: '2026-12-25T12:00:00Z', usadoEm: null, usadoPor: null }]
        return { id: 1, email: null, link: 'http://localhost:5173/cadastro?convite=xyz', expiraEm: '2026-12-25T12:00:00Z' }
      }
      if (path === '/admin/convites') return lista
      return []
    }
    abrir(<ConfigPage />)
    expect(await screen.findByRole('link', { name: 'Convites' })).toBeTruthy()
    expect(await screen.findByText('Nenhum convite ainda.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Gerar convite' }))
    expect(await screen.findByText('http://localhost:5173/cadastro?convite=xyz')).toBeTruthy()
    expect(await screen.findByText('Esperando')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Copiar http://localhost:5173/cadastro?convite=xyz' })).toBeTruthy()
    await semViolacoes()
  })
})

describe('vincular o bot', () => {
  beforeEach(() => tokenStore.set('token-de-teste'))

  it('mostra o comando e, quando o /vincular chega, troca para vinculado', async () => {
    let vinculado = false
    responder = ({ path, method }) => {
      if (path === '/bot' ) return { usuario: 'cofrinho_bot', link: 'https://t.me/cofrinho_bot', vinculado }
      if (path === '/bot/vinculo' && method === 'POST')
        return { codigo: '482913', expiraEm: new Date(Date.now() + 600_000).toISOString(), link: 'https://t.me/cofrinho_bot?start=482913' }
      return []
    }
    abrir(<BotPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Vincular' }))
    expect(await screen.findByText('/vincular 482913')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Abrir no Telegram e vincular/ }).getAttribute('href')).toBe(
      'https://t.me/cofrinho_bot?start=482913',
    )
    await semViolacoes()

    vinculado = true // a pessoa mandou o /vincular no Telegram
    expect(await screen.findByText('O seu Telegram está ligado a esta conta.', {}, { timeout: 5000 })).toBeTruthy()
    expect(screen.getByText('Telegram vinculado')).toBeTruthy()
  })
})
