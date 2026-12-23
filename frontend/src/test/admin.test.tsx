// @vitest-environment jsdom
/**
 * Etapa 22: área de Admin. Só aparece para admin (menu lateral e "Mais"), mostra
 * "não encontrada" para os outros, pede a senha de novo quando o servidor responde
 * REAUTH e refaz a ação sozinha. O "servidor" é um mock de api().
 */
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError, tokenStore } from '../api/client'
import type { PainelAdmin } from '../api/types'
import { AppShell } from '../app/AppShell'
import { ConnectAccountProvider } from '../app/connect/ConnectAccount'
import { ScopeProvider } from '../app/scope'
import { resolveRedirect } from '../lib/router'
import { AdminPage } from '../pages/admin/AdminPage'
import { ConfigPage } from '../pages/ConfigPage'
import { polyfillDom, renderWithProviders } from './dom'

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

const ANA = { id: 2, nome: 'Ana Demo', email: 'ana.demo@exemplo.com', admin: true, papel: 'ADMIN', temSenha: true, google: false, tourVisto: true, avatar: 6 }
const BRUNO = { ...ANA, id: 3, nome: 'Bruno Demo', email: 'bruno.demo@exemplo.com', admin: false, papel: 'USER' }

const ponto = (inicio: string, n: number) => ({ inicio, cadastros: n, cadastrosEmail: n, cadastrosGoogle: 0, ativos: n + 1, logins: n * 2 })
const PAINEL: PainelAdmin = {
  periodo: '7D',
  de: '2026-12-17',
  ate: '2026-12-23',
  numeros: { usuarios: 3, novos7: 2, ativosHoje: 2, ativos7: 3, ativos30: 3 },
  porDia: ['17', '18', '19', '20', '21', '22', '23'].map((d, i) => ponto(`2026-12-${d}`, i % 2)),
  porSemana: [ponto('2026-12-14', 1), ponto('2026-12-21', 2)],
  funil: [
    { chave: 'CADASTRO', nome: 'Se cadastraram', pessoas: 3 },
    { chave: 'EMAIL_CONFIRMADO', nome: 'Confirmaram o e-mail', pessoas: 3 },
    { chave: 'PRIMEIRA_CONTA', nome: 'Criaram a 1ª conta', pessoas: 2 },
    { chave: 'PRIMEIRO_LANCAMENTO', nome: 'Fizeram o 1º lançamento', pessoas: 2 },
    { chave: 'ALGUM', nome: 'Importaram OFX, conectaram banco ou ligaram o bot', pessoas: 1 },
    { chave: 'PRIMEIRO_OFX', nome: 'Importaram um OFX', pessoas: 1 },
    { chave: 'BANCO_CONECTADO', nome: 'Conectaram um banco', pessoas: 0 },
    { chave: 'BOT_VINCULADO', nome: 'Ligaram o bot', pessoas: 1 },
  ],
  retencao: [{ semana: '2026-11-02', cadastros: 2, elegiveis7: 2, voltaram7: 1, elegiveis30: 2, voltaram30: 1 }],
  emails: { hoje: 4, limite: 300 },
}

async function semViolacoes() {
  const r = await axe.run(document.body, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    rules: { 'color-contrast': { enabled: false } },
  })
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 100)).join(' | ')}`)).toEqual([])
}

function shell() {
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

beforeEach(() => {
  polyfillDom()
  localStorage.clear()
  tokenStore.set('token-de-teste')
  chamadas = []
  window.location.hash = '#/panorama'
})
afterEach(cleanup)

describe('quem vê o Admin', () => {
  it('usuário comum não vê o item Admin no menu nem no "Mais"', async () => {
    responder = ({ path }) => (path === '/auth/me' ? BRUNO : path === '/open-finance' ? { configurado: false, conexoes: [] } : [])
    shell()
    const lateral = screen.getByRole('complementary')
    await waitFor(() => expect(within(lateral).getByText('Bruno Demo')).toBeTruthy())
    expect(within(lateral).queryByRole('link', { name: 'Admin' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /^Mais$/ }))
    const mais = await screen.findByRole('dialog', { name: 'Mais' })
    expect(within(mais).getByRole('link', { name: 'Configurações' })).toBeTruthy()
    expect(within(mais).queryByRole('link', { name: 'Admin' })).toBeNull()
  })

  it('admin vê o item Admin no menu e no "Mais"', async () => {
    responder = ({ path }) => (path === '/auth/me' ? ANA : path === '/open-finance' ? { configurado: false, conexoes: [] } : [])
    shell()
    const lateral = screen.getByRole('complementary')
    expect(await within(lateral).findByRole('link', { name: 'Admin' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /^Mais$/ }))
    const mais = await screen.findByRole('dialog', { name: 'Mais' })
    expect(within(mais).getByRole('link', { name: 'Admin' }).getAttribute('href')).toBe('#/admin')
  })

  it('para usuário comum, /admin é "Página não encontrada" e nada de admin é pedido', async () => {
    window.location.hash = '#/admin'
    responder = ({ path }) => (path === '/auth/me' ? BRUNO : [])
    renderWithProviders(<AdminPage />)
    expect(await screen.findByText('Página não encontrada')).toBeTruthy()
    expect(chamadas.some((c) => c.path.startsWith('/admin'))).toBe(false)
  })

  it('convites saíram das Configurações (o endereço antigo leva ao Admin)', async () => {
    window.location.hash = '#/config'
    responder = ({ path }) => (path === '/auth/me' ? ANA : path === '/open-finance' ? { configurado: false, conexoes: [] } : [])
    renderWithProviders(<ConfigPage />)
    expect(await screen.findByRole('link', { name: 'Perfil' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Convites' })).toBeNull()
    expect(resolveRedirect('/config?secao=convites')).toBe('/admin?aba=convites')
  })
})

describe('Admin', () => {
  it('métricas: números, gráficos com tabela, funil, retenção e e-mails', async () => {
    window.location.hash = '#/admin'
    responder = ({ path }) => (path === '/auth/me' ? ANA : path === '/admin/metricas' ? PAINEL : [])
    renderWithProviders(<AdminPage />)
    expect(await screen.findByText('Ativos em 30 dias')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Cadastros' })).toBeTruthy()
    expect(screen.getByText('Fizeram o 1º lançamento')).toBeTruthy()
    expect(screen.getAllByText('50% (1 de 2)')).toHaveLength(2)
    expect(screen.getByRole('progressbar', { name: '4 de 300 e-mails hoje' })).toBeTruthy()
    fireEvent.click(screen.getByRole('radio', { name: '1A' }))
    await waitFor(() => expect(chamadas.some((c) => c.path === '/admin/metricas')).toBe(true))
    await semViolacoes()
  })

  it('gerar convite depois de 15 minutos pede a senha e refaz o pedido sozinho', async () => {
    window.location.hash = '#/admin?aba=convites'
    let confirmou = false
    let lista: unknown[] = []
    responder = ({ path, method, body }) => {
      if (path === '/auth/me') return ANA
      if (path === '/admin/cadastro') return { modo: 'CONVITE', padrao: 'CONVITE' }
      if (path === '/admin/reconfirmar') {
        if (body.senha !== 'pao de queijo quentinho') throw new ApiError(422, 'Não confere. Tente de novo.')
        confirmou = true
        return undefined
      }
      if (path === '/admin/convites' && method === 'POST') {
        if (!confirmou) throw new ApiError(403, 'Para continuar, confirme que é você.', 'REAUTH')
        lista = [{ id: 1, email: null, situacao: 'PENDENTE', criadoEm: '2026-12-23T12:00:00Z', expiraEm: '2026-12-30T12:00:00Z', usadoEm: null, usadoPor: null }]
        return { id: 1, email: null, link: 'http://localhost:5173/cadastro?convite=xyz', expiraEm: '2026-12-30T12:00:00Z' }
      }
      if (path === '/admin/convites') return lista
      if (path === '/auth/cadastro') return { modo: 'CONVITE', googleClientId: null }
      return []
    }
    renderWithProviders(<AdminPage />)
    expect(await screen.findByText('Nenhum convite ainda.')).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Só com convite' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'Gerar convite' }))

    const dialogo = await screen.findByRole('dialog', { name: 'Confirme que é você' })
    fireEvent.change(within(dialogo).getByLabelText('Sua senha'), { target: { value: 'errada' } })
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Confirmar' }))
    expect(await within(dialogo).findByText('Não confere. Tente de novo.')).toBeTruthy()
    fireEvent.change(within(dialogo).getByLabelText('Sua senha'), { target: { value: 'pao de queijo quentinho' } })
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('http://localhost:5173/cadastro?convite=xyz')).toBeTruthy()
    expect(chamadas.filter((c) => c.path === '/admin/convites' && c.method === 'POST')).toHaveLength(2)
    expect(await screen.findByText('Esperando')).toBeTruthy()
    await semViolacoes()
  })

  it('usuários: lista sem dado financeiro; desativar pede confirmação', async () => {
    window.location.hash = '#/admin?aba=usuarios'
    const usuarios = [
      { id: 2, nome: 'Ana Demo', email: 'ana.demo@exemplo.com', avatar: 6, papel: 'ADMIN', cadastroEm: '2026-11-02T12:00:00Z', ultimoAcesso: '2026-12-23', metodo: 'EMAIL', google: false, status: 'ATIVO' },
      { id: 3, nome: 'Bruno Demo', email: 'bruno.demo@exemplo.com', avatar: 2, papel: 'USER', cadastroEm: '2026-11-03T12:00:00Z', ultimoAcesso: '2026-12-20', metodo: 'GOOGLE', google: true, status: 'ATIVO' },
      { id: 4, nome: 'Carla Demo', email: 'carla.demo@exemplo.com', avatar: 9, papel: 'USER', cadastroEm: '2026-12-22T12:00:00Z', ultimoAcesso: null, metodo: 'EMAIL', google: false, status: 'PENDENTE' },
    ]
    responder = ({ path, method }) => {
      if (path === '/auth/me') return ANA
      if (path === '/admin/usuarios') return usuarios
      if (method === 'POST') return undefined
      return []
    }
    renderWithProviders(<AdminPage />)
    expect(await screen.findByText('Bruno Demo')).toBeTruthy()
    expect(screen.getByText('E-mail não confirmado')).toBeTruthy()
    expect(screen.getByText('Ainda não')).toBeTruthy()
    // a admin não pode ser desativada por aqui
    expect(screen.queryByRole('button', { name: 'Desativar a conta de Ana Demo' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Reenviar código' }))
    await waitFor(() => expect(chamadas.some((c) => c.path === '/admin/usuarios/4/reenviar-codigo')).toBe(true))

    fireEvent.click(screen.getByRole('button', { name: 'Desativar a conta de Bruno Demo' }))
    const confirma = await screen.findByRole('dialog', { name: 'Desativar a conta de Bruno Demo?' })
    fireEvent.click(within(confirma).getByRole('button', { name: 'Desativar' }))
    await waitFor(() => expect(chamadas.some((c) => c.path === '/admin/usuarios/3/desativar')).toBe(true))
    await semViolacoes()
  })

  it('registro: quem fez o quê e quando, só leitura', async () => {
    window.location.hash = '#/admin?aba=registro'
    responder = ({ path }) => {
      if (path === '/auth/me') return ANA
      if (path === '/admin/registro')
        return [
          { id: 2, admin: 'Ana Demo', acao: 'MODO_CADASTRO', alvo: null, detalhe: 'CONVITE para FECHADO', em: '2026-12-23T13:00:00Z' },
          { id: 1, admin: 'Ana Demo', acao: 'USUARIO_DESATIVADO', alvo: 'bruno.demo@exemplo.com', detalhe: null, em: '2026-12-23T12:00:00Z' },
        ]
      return []
    }
    renderWithProviders(<AdminPage />)
    expect(await screen.findByText('de só com convite para fechado')).toBeTruthy()
    expect(screen.getByText(': bruno.demo@exemplo.com')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
    await semViolacoes()
  })
})

describe('privacidade', () => {
  it('abre sem login e diz que quem administra não vê dado financeiro', async () => {
    tokenStore.set(null)
    window.location.hash = '#/privacidade'
    responder = () => ({ modo: 'ABERTO', googleClientId: null })
    const { default: App } = await import('../App')
    renderWithProviders(<App />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Privacidade' })).toBeTruthy()
    expect(screen.getByText(/não vê saldo, lançamento, conta ou categoria de ninguém/)).toBeTruthy()
    expect(screen.getByText(/O seu IP não é guardado/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar para o login' })).toBeTruthy()
    await semViolacoes()
  })

  it('o login e o cadastro levam à política de privacidade', async () => {
    tokenStore.set(null)
    window.location.hash = ''
    responder = () => ({ modo: 'ABERTO', googleClientId: null })
    const { LoginPage } = await import('../pages/LoginPage')
    renderWithProviders(<LoginPage />)
    expect((await screen.findByRole('link', { name: 'Privacidade' })).getAttribute('href')).toBe('#/privacidade')
    fireEvent.click(await screen.findByRole('button', { name: 'Criar conta' }))
    expect((await screen.findByRole('link', { name: 'política de privacidade' })).getAttribute('href')).toBe('#/privacidade')
  })
})
