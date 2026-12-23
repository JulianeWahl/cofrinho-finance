// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { api } from '../../api/client'
import type { ConexaoBancaria } from '../../api/types'
import type { PluggyConnectOptions } from './pluggy'
import { polyfillDom, renderWithProviders } from '../../test/dom'
import { ScopeProvider } from '../scope'
import { ConnectAccountProvider, useConnectAccount } from './ConnectAccount'

const CONEXAO: ConexaoBancaria = {
  id: 7,
  itemId: 'item-12345678',
  banco: 'Nubank',
  status: 'UPDATED',
  erro: null,
  ultimaSync: null,
  contas: [
    { id: 70, nome: 'Conta Corrente', numero: '0001-1234', tipo: 'BANK', moeda: 'BRL', saldo: 950, accountId: null, accountNome: null },
  ],
}

let configurado = true

vi.mock('../../api/client', async (original) => ({
  ...(await original<typeof import('../../api/client')>()),
  api: vi.fn(async (path: string, opts?: { method?: string; body?: Record<string, unknown> }) => {
    const m = opts?.method ?? 'GET'
    if (path === '/accounts' && m === 'GET') return []
    if (path === '/accounts' && m === 'POST') return { id: 99, saldoAtual: 0, ...opts?.body }
    if (path === '/open-finance') return { configurado, includeSandbox: true, conexoes: [] }
    if (path === '/open-finance/connect-token') return { accessToken: 'token-de-teste' }
    if (path === '/open-finance/conexoes') return CONEXAO
    if (path.startsWith('/open-finance/contas/')) return CONEXAO
    if (path.endsWith('/sincronizar')) return { importadas: 12, contas: [], avisos: [] }
    return null
  }),
}))

const chamadas = () => vi.mocked(api).mock.calls.map(([p, o]) => `${(o as { method?: string })?.method ?? 'GET'} ${p}`)

function Abrir() {
  const connect = useConnectAccount()
  return (
    <button type="button" onClick={() => connect.open()}>
      Abrir
    </button>
  )
}

function renderDialog() {
  renderWithProviders(
    <ScopeProvider>
      <ConnectAccountProvider>
        <Abrir />
      </ConnectAccountProvider>
    </ScopeProvider>,
  )
  const opener = screen.getByRole('button', { name: 'Abrir' })
  opener.focus()
  fireEvent.click(opener)
  return opener
}

const dialogo = () => document.querySelector('dialog')!

describe('diálogo "Adicionar conta"', () => {
  beforeEach(() => {
    polyfillDom()
    localStorage.clear()
    configurado = true
    vi.mocked(api).mockClear()
  })
  afterEach(() => {
    cleanup()
    delete window.PluggyConnect
  })

  it('abre na tela atual, com título ligado por aria-labelledby e as duas opções', async () => {
    renderDialog()
    expect(dialogo().open).toBe(true)
    const titulo = document.getElementById(dialogo().getAttribute('aria-labelledby')!)
    expect(titulo?.textContent).toBe('Adicionar conta')
    await waitFor(() => expect(within(dialogo()).getByRole('button', { name: /Conectar banco/ })).toHaveProperty('disabled', false))
    expect(within(dialogo()).getByRole('button', { name: /Conta manual/ })).toBeTruthy()
    expect(window.location.hash).toBe('')
  })

  it('sem Pluggy no servidor (site público), só a conta manual, sem botão de banco morto', async () => {
    configurado = false
    renderDialog()
    expect(await within(dialogo()).findByText('Conexão automática com bancos: em breve.')).toBeTruthy()
    expect(within(dialogo()).queryByRole('button', { name: /Conectar banco/ })).toBeNull()
    const manual = within(dialogo()).getByRole('button', { name: /Conta manual/ })
    expect(manual.textContent).toContain('em reais, euros ou dólares. Você lança pelo bot ou importa o extrato do banco (OFX).')
  })

  it('conta manual: cria, fecha, avisa por aria-live e devolve o foco', async () => {
    const opener = renderDialog()
    fireEvent.click(within(dialogo()).getByRole('button', { name: /Conta manual/ }))
    expect(document.getElementById(dialogo().getAttribute('aria-labelledby')!)?.textContent).toBe('Conta manual')

    fireEvent.click(within(dialogo()).getByRole('button', { name: 'Wise (EUR)' }))
    expect((within(dialogo()).getByLabelText('Nome') as HTMLInputElement).value).toBe('Wise')
    fireEvent.click(within(dialogo()).getByRole('button', { name: 'Criar conta' }))

    await waitFor(() => expect(dialogo().open).toBe(false))
    expect(chamadas()).toContain('POST /accounts')
    const corpo = vi.mocked(api).mock.calls.find(([p, o]) => p === '/accounts' && o?.method === 'POST')![1]!.body
    expect(corpo).toMatchObject({ nome: 'Wise', moeda: 'EUR', tipo: 'CORRENTE' })

    const aviso = screen.getByText('Conta criada')
    expect(aviso.closest('[aria-live]')?.getAttribute('aria-live')).toBe('polite')
    expect(document.activeElement).toBe(opener)
  })

  it('Esc fecha e o foco volta para quem abriu', () => {
    const opener = renderDialog()
    fireEvent(dialogo(), new Event('cancel', { cancelable: true }))
    expect(dialogo().open).toBe(false)
    expect(document.activeElement).toBe(opener)
  })

  it('banco: Pluggy por cima, depois escolhe onde cai, conclui e sincroniza', async () => {
    let opcoes: PluggyConnectOptions | null = null
    window.PluggyConnect = class {
      constructor(o: PluggyConnectOptions) {
        opcoes = o
      }
      init() {}
    }
    renderDialog()
    const banco = await within(dialogo()).findByRole('button', { name: /Conectar banco/ })
    await waitFor(() => expect(banco).toHaveProperty('disabled', false))
    fireEvent.click(banco)
    fireEvent.click(within(dialogo()).getByRole('button', { name: 'Continuar na Pluggy' }))

    // o diálogo sai da frente enquanto a janela da Pluggy está aberta
    await waitFor(() => expect(opcoes).not.toBeNull())
    expect(dialogo().open).toBe(false)
    expect(opcoes!.connectToken).toBe('token-de-teste')
    expect(opcoes!.includeSandbox).toBe(true)

    await act(async () => {
      opcoes!.onSuccess!({ item: { id: 'item-12345678' } })
      opcoes!.onClose!()
    })

    // volta no passo 3, no mesmo lugar
    await waitFor(() => expect(dialogo().open).toBe(true))
    expect(document.getElementById(dialogo().getAttribute('aria-labelledby')!)?.textContent).toBe(
      'Onde cada conta do Nubank cai?',
    )
    expect(within(dialogo()).getByRole('button', { name: /^Vai para Criar conta nova/ })).toBeTruthy()

    fireEvent.click(within(dialogo()).getByRole('button', { name: 'Concluir' }))
    await waitFor(() => expect(dialogo().open).toBe(false))
    expect(chamadas()).toEqual(
      expect.arrayContaining([
        'POST /open-finance/connect-token',
        'POST /open-finance/conexoes',
        'POST /accounts',
        'PUT /open-finance/contas/70',
      ]),
    )
    expect(screen.getByText('Conta conectada')).toBeTruthy()
    await waitFor(() => expect(chamadas()).toContain('POST /open-finance/conexoes/7/sincronizar'))
    expect(await screen.findByText('Nubank: 12 lançamentos importados')).toBeTruthy()
  })

  it('erro na Pluggy: volta ao diálogo com "Tentar de novo"', async () => {
    let opcoes: PluggyConnectOptions | null = null
    window.PluggyConnect = class {
      constructor(o: PluggyConnectOptions) {
        opcoes = o
      }
      init() {}
    }
    renderDialog()
    const banco = await within(dialogo()).findByRole('button', { name: /Conectar banco/ })
    await waitFor(() => expect(banco).toHaveProperty('disabled', false))
    fireEvent.click(banco)
    fireEvent.click(within(dialogo()).getByRole('button', { name: 'Continuar na Pluggy' }))
    await waitFor(() => expect(opcoes).not.toBeNull())
    await act(async () => {
      opcoes!.onError!({ message: 'Banco fora do ar' })
      opcoes!.onClose!()
    })
    await waitFor(() => expect(dialogo().open).toBe(true))
    expect(within(dialogo()).getByRole('alert').textContent).toContain('Banco fora do ar')
    expect(within(dialogo()).getByRole('button', { name: 'Tentar de novo' })).toBeTruthy()
  })
})
