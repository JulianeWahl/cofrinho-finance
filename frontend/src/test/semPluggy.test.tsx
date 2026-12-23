// @vitest-environment jsdom
/**
 * Site público sem a Pluggy: nada de botão de banco morto. O caminho principal é o extrato (OFX),
 * com passo a passo. Com as chaves da Pluggy (instalação local), tudo continua como antes.
 */
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Account } from '../api/types'
import { ConnectAccountProvider } from '../app/connect/ConnectAccount'
import { ScopeProvider } from '../app/scope'
import { TourBoasVindas } from '../components/tour/TourBoasVindas'
import { BotPage } from '../pages/BotPage'
import { NoAccounts } from '../pages/common'
import { ImportPage } from '../pages/ImportPage'
import { polyfillDom, renderWithProviders } from './dom'

let configurado = false
let contas: Account[] = []

vi.mock('../api/client', async (original) => ({
  ...(await original<typeof import('../api/client')>()),
  api: vi.fn(async (path: string) => {
    if (path === '/open-finance') return { configurado, includeSandbox: false, conexoes: [] }
    if (path === '/accounts') return contas
    if (path === '/bot') return { usuario: 'cofrinho_demo_bot', link: null, vinculado: false }
    if (path.startsWith('/categories')) return []
    return {}
  }),
}))

const CONTA = {
  id: 1, nome: 'Conta corrente', tipo: 'CORRENTE', moeda: 'BRL', saldoInicial: 0, saldoAtual: 0, ativa: true, gatinho: 2,
} as unknown as Account

function montar(ui: React.ReactNode) {
  return renderWithProviders(
    <ScopeProvider>
      <ConnectAccountProvider>
        <main>{ui}</main>
      </ConnectAccountProvider>
    </ScopeProvider>,
  )
}

async function semViolacoes() {
  const r = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } })
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 80)).join(' | ')}`)).toEqual([])
}

beforeEach(() => {
  polyfillDom()
  localStorage.clear()
  configurado = false
  contas = [CONTA]
})
afterEach(() => cleanup())

describe('Importar, sem a Pluggy no servidor (site público)', () => {
  it('só o extrato: sem abas, sem "Conectar banco", com o passo a passo do OFX e o "em breve"', async () => {
    montar(<ImportPage />)
    expect(await screen.findByRole('heading', { name: 'Importar extrato' })).toBeTruthy()
    expect(screen.queryByText(/Conectar banco/)).toBeNull()
    expect(screen.queryByRole('radiogroup', { name: 'Como importar' })).toBeNull()
    expect(screen.getByText('Como baixar o OFX no app do banco')).toBeTruthy()
    expect(screen.getByText('Conexão automática com bancos: em breve.')).toBeTruthy()
    await semViolacoes()
  })

  it('sem nenhuma conta ainda, o OFX continua disponível (a conta nasce do arquivo)', async () => {
    contas = []
    montar(<ImportPage />)
    expect(await screen.findByRole('button', { name: 'Escolher arquivo' })).toBeTruthy()
    expect(screen.queryByText('Seu cofrinho ainda está vazio')).toBeNull()
  })

  it('com a Pluggy (instalação local), as duas abas continuam', async () => {
    configurado = true
    montar(<ImportPage />)
    expect(await screen.findByRole('heading', { name: 'Importar e bancos' })).toBeTruthy()
    expect(screen.getByText(/Conectar banco/)).toBeTruthy()
    expect(screen.getByText('Como baixar o OFX no app do banco')).toBeTruthy()
  })
})

describe('estados vazios, bot e tour sem a Pluggy', () => {
  it('cofrinho vazio: o caminho principal é importar o extrato', async () => {
    montar(<NoAccounts />)
    const link = await screen.findByRole('link', { name: 'Importar extrato (OFX)' })
    expect(link.getAttribute('href')).toContain('secao=importar')
    expect(screen.getByRole('button', { name: 'Adicionar conta' })).toBeTruthy()
    expect(screen.queryByText(/Conecte um banco/)).toBeNull()
  })

  it('cofrinho vazio com a Pluggy: o texto de antes', async () => {
    configurado = true
    montar(<NoAccounts />)
    expect(await screen.findByText(/Conecte um banco/)).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Importar extrato (OFX)' })).toBeNull()
  })

  it('página Bot: o /sincronizar só aparece com a Pluggy', async () => {
    montar(<BotPage />)
    await screen.findByText('/gasto 25,90 Mercado feira', { exact: false })
    await waitFor(() => expect(screen.queryByText('/sincronizar')).toBeNull())
    cleanup()
    configurado = true
    montar(<BotPage />)
    expect(await screen.findByText('/sincronizar')).toBeTruthy()
  })

  it('tour: o 1º passo fala do extrato, sem Open Finance, e leva para a importação', async () => {
    montar(<TourBoasVindas nome="Ana" />)
    const d = await screen.findByRole('dialog', { name: 'Boas-vindas, Ana!' })
    await waitFor(() => expect(within(d).getByRole('button', { name: 'Importar extrato' })).toBeTruthy())
    expect(d.textContent).toContain('Importe o extrato do banco (OFX)')
    expect(d.textContent).not.toContain('Open Finance')
  })
})
