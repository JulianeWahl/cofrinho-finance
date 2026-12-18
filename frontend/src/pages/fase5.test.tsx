// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { api } from '../api/client'
import type { Account, Transaction } from '../api/types'
import { ScopeProvider } from '../app/scope'
import { IconPicker, TileColorPicker } from '../components/forms'
import { TransactionRow } from '../components/transactions/TransactionRow'
import { ToastProvider } from '../components/ui'
import { polyfillDom } from '../test/dom'
import { InstallmentsPage } from './InstallmentsPage'

let falhar = true

const CONTA: Account = {
  id: 1,
  nome: 'Nubank',
  moeda: 'BRL',
  tipo: 'CORRENTE',
  instituicao: null,
  saldoInicial: 0,
  saldoAtual: 0,
  limite: null,
  limiteDisponivel: null,
  diaFechamento: null,
  diaVencimento: null,
}

vi.mock('../api/client', async (original) => ({
  ...(await original<typeof import('../api/client')>()),
  api: vi.fn(async (path: string) => {
    if (path === '/accounts') return [CONTA]
    if (path === '/installments') {
      if (falhar) throw new Error('Não deu para carregar os parcelamentos')
      return { itens: [] }
    }
    return null
  }),
}))

function montar(ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  )
}

const T: Transaction = {
  id: 9,
  accountId: 1,
  accountNome: 'Nubank',
  moeda: 'BRL',
  categoryId: 2,
  categoryNome: 'Mercado',
  categoryIcone: '🛒',
  tipo: 'DESPESA',
  valor: 42.5,
  descricao: 'Feira',
  data: '2026-12-10',
  criadoEm: '2026-12-10T10:00:00',
  oculta: false,
  transferId: null,
  installmentPlanId: null,
  parcelaNumero: null,
  totalParcelas: null,
  origem: 'MANUAL',
}

beforeEach(() => {
  polyfillDom()
  localStorage.clear()
  falhar = true
  vi.mocked(api).mockClear()
})
afterEach(cleanup)

describe('linha do extrato', () => {
  it('valor com sinal e tipo escrito; olho diz o estado com aria-pressed', () => {
    const toggle = vi.fn()
    const exibir = (value: number, currency: string) => ({ value, currency })
    const { rerender } = render(<TransactionRow t={T} exibir={exibir} onToggleOculta={toggle} busy={false} />)
    const item = screen.getByRole('listitem')
    expect(item.textContent).toContain('saída')
    expect(item.textContent).toContain('42,50')
    const olho = screen.getByRole('button', { name: 'Ocultar Feira dos relatórios' })
    expect(olho.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(olho)
    expect(toggle).toHaveBeenCalledWith(T)

    rerender(<TransactionRow t={{ ...T, oculta: true }} exibir={exibir} onToggleOculta={toggle} busy={false} />)
    const olho2 = screen.getByRole('button', { name: /Feira/ })
    expect(olho2.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText('Oculta')).toBeTruthy()
  })
})

describe('seletor de ícone', () => {
  function Seletor() {
    const [v, setV] = useState('')
    return <IconPicker value={v} cor={null} onChange={setV} />
  }

  it('cada ícone tem nome e a cor mostra o ícone escolhido', () => {
    function Cor() {
      const [c, setC] = useState<'azul' | 'laranja' | 'turquesa' | 'amarelo' | 'rosa' | 'verde' | 'roxo' | 'cinza'>('azul')
      return <TileColorPicker icone="carrinho" value={c} onChange={setC} />
    }
    render(
      <>
        <Seletor />
        <Cor />
      </>,
    )
    expect(screen.getByRole('radio', { name: 'Carrinho de mercado' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Azul' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(screen.getByRole('radio', { name: 'Verde' }))
    expect(screen.getByRole('radio', { name: 'Verde' }).getAttribute('aria-checked')).toBe('true')
  })

  it('só um item no Tab e as setas andam pela grade', () => {
    render(<Seletor />)
    const radios = screen.getAllByRole('radio')
    expect(radios.filter((r) => r.tabIndex === 0)).toHaveLength(1)
    act(() => radios[0].focus())
    fireEvent.keyDown(radios[0], { key: 'ArrowRight' })
    expect(screen.getAllByRole('radio')[1].getAttribute('aria-checked')).toBe('true')
    expect(document.activeElement).toBe(screen.getAllByRole('radio')[1])
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(screen.getAllByRole('radio')[9])
    fireEvent.keyDown(document.activeElement!, { key: 'End' })
    const todos = screen.getAllByRole('radio')
    expect(document.activeElement).toBe(todos[todos.length - 1])
  })
})

describe('tela com erro', () => {
  it('Parcelamentos mostra "Tentar de novo", que busca de novo', async () => {
    montar(
      <ScopeProvider>
        <InstallmentsPage />
      </ScopeProvider>,
    )
    const alerta = await screen.findByRole('alert')
    expect(alerta.textContent).toContain('Não deu para carregar os parcelamentos')

    falhar = false
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    })
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    expect(vi.mocked(api).mock.calls.filter(([p]) => p === '/installments')).toHaveLength(2)
  })
})
