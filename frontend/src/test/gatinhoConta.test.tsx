// @vitest-environment jsdom
/**
 * Cada conta e cada cartão tem um dos 10 gatinhos dos avatares. Conta nova já nasce com
 * um livre (nem o do avatar nem o de outra conta); na edição a troca salva na hora; e o
 * gatinho aparece onde a conta aparece, sem tirar o tipo e a moeda do texto.
 */
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { api } from '../api/client'
import type { Account, Transaction } from '../api/types'
import { AccountsPopover } from '../app/AccountsPopover'
import { ConnectAccountProvider } from '../app/connect/ConnectAccount'
import { ScopeProvider } from '../app/scope'
import { AccountForm } from '../components/accounts/AccountForm'
import { sortearGatinhoLivre } from '../components/accounts/GatinhoDaConta'
import { AccountsCard } from '../components/overview/AccountsCard'
import { TransactionRow } from '../components/transactions/TransactionRow'
import { polyfillDom, renderWithProviders } from './dom'

const conta = (id: number, nome: string, gatinho: number, p: Partial<Account> = {}): Account => ({
  id, nome, moeda: 'BRL', tipo: 'CORRENTE', instituicao: null, saldoInicial: 0, saldoAtual: 100,
  limite: null, limiteDisponivel: null, diaFechamento: null, diaVencimento: null, gatinho, ...p,
})

let contas: Account[]

vi.mock('../api/client', async (original) => ({
  ...(await original<typeof import('../api/client')>()),
  api: vi.fn(async (path: string, opts?: { method?: string; body?: Record<string, unknown> }) => {
    if (path === '/auth/me') return { id: 6, nome: 'Ana Demo', email: 'ana.demo@exemplo.com', avatar: 1 }
    if (path === '/accounts' && opts?.method === 'POST') return conta(99, String(opts.body?.nome), Number(opts.body?.gatinho))
    if (path === '/accounts') return contas
    const troca = /^\/accounts\/(\d+)\/gatinho$/.exec(path)
    if (troca) return { ...contas.find((a) => a.id === Number(troca[1]))!, gatinho: Number(opts?.body?.gatinho) }
    if (path === '/open-finance') return { configurado: false, includeSandbox: false, conexoes: [] }
    if (path === '/cards') return []
    return new Promise(() => {})
  }),
}))

function abrir(ui: React.ReactNode) {
  return renderWithProviders(
    <ScopeProvider>
      <ConnectAccountProvider>{ui}</ConnectAccountProvider>
    </ScopeProvider>,
  )
}

/** O arquivo do gatinho de uma imagem (avatar-N-64.webp), ou null. */
const gatinhoDa = (img: Element | null) => {
  const n = /avatar-(\d+)-/.exec(img?.getAttribute('src') ?? '')?.[1]
  return n ? String(Number(n)) : null
}

beforeEach(() => {
  polyfillDom()
  localStorage.clear()
  vi.mocked(api).mockClear()
  // avatar 1; as contas usam 2, 3 e 4
  contas = [
    conta(1, 'Nubank', 2),
    conta(2, 'Poupança', 3, { tipo: 'POUPANCA' }),
    conta(3, 'Black', 4, { tipo: 'CARTAO', limite: 1000, limiteDisponivel: 800, diaFechamento: 3, diaVencimento: 10, saldoAtual: -200 }),
  ]
})
afterEach(cleanup)

describe('Gatinho da conta', () => {
  it('sorteio: só gatinhos livres; sem livre, qualquer um menos o do avatar', () => {
    for (let i = 0; i < 50; i++) {
      const g = sortearGatinhoLivre(1, [2, 3, 4])
      expect(g).toBeGreaterThanOrEqual(5)
      expect(g).toBeLessThanOrEqual(10)
    }
    const todos = [2, 3, 4, 5, 6, 7, 8, 9, 10]
    for (let i = 0; i < 20; i++) expect(sortearGatinhoLivre(1, todos)).not.toBe(1)
  })

  it('conta nova: a grade dos 10 já vem com um livre marcado, e ele vai junto ao criar', async () => {
    const onDone = vi.fn()
    abrir(<AccountForm onDone={onDone} onCancel={() => {}} />)
    const grade = await screen.findByRole('group', { name: 'Gatinho da conta' })
    await waitFor(() => expect(within(grade).getAllByRole('radio')).toHaveLength(10))
    // com o avatar (1) e as contas (2, 3, 4) carregados, o marcado é um livre
    await waitFor(() => {
      const marcado = within(grade).getAllByRole('radio').find((r) => (r as HTMLInputElement).checked) as HTMLInputElement
      expect(Number(marcado.value)).toBeGreaterThanOrEqual(5)
    })

    // a pessoa escolhe outro e cria
    fireEvent.click(within(grade).getByRole('radio', { name: 'Gatinho 7' }))
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Wise' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    const post = vi.mocked(api).mock.calls.find(([p, o]) => p === '/accounts' && (o as { method?: string })?.method === 'POST')
    expect((post?.[1] as { body: { gatinho: number } }).body.gatinho).toBe(7)
  })

  it('editar: o atual marcado, e trocar salva na hora (sem apertar Salvar)', async () => {
    abrir(<AccountForm conta={contas[0]} onDone={() => {}} onCancel={() => {}} />)
    const grade = await screen.findByRole('group', { name: 'Gatinho da conta' })
    expect((within(grade).getByRole('radio', { name: 'Gatinho 2' }) as HTMLInputElement).checked).toBe(true)
    fireEvent.click(within(grade).getByRole('radio', { name: 'Gatinho 9' }))
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/accounts/1/gatinho', { method: 'PUT', body: { gatinho: 9 } }),
    )
    await waitFor(() => expect((within(grade).getByRole('radio', { name: 'Gatinho 9' }) as HTMLInputElement).checked).toBe(true))
    // não mandou o resto do formulário
    expect(vi.mocked(api).mock.calls.some(([p, o]) => p === '/accounts/1' && (o as { method?: string })?.method === 'PUT')).toBe(false)
  })

  it('card "Suas contas": o gatinho de cada conta, com o tipo em texto', async () => {
    abrir(<AccountsCard display={null} />)
    const card = (await screen.findByRole('heading', { name: 'Suas contas' })).closest('section') as HTMLElement
    await waitFor(() => expect(within(card).getAllByRole('listitem')).toHaveLength(3))
    const linhas = within(card).getAllByRole('listitem')
    expect(linhas.map((l) => gatinhoDa(l.querySelector('img')))).toEqual(['2', '3', '4'])
    expect(linhas[0].textContent).toContain('Conta corrente')
    expect(linhas[1].textContent).toContain('Poupança')
    expect(linhas[2].textContent).toContain('Cartão')
  })

  it('menu "Suas contas" do topo: o gatinho no lugar do ícone e o tipo em texto', async () => {
    abrir(<AccountsPopover />)
    fireEvent.click(await screen.findByRole('button', { name: /Contas/ }))
    const black = await screen.findByRole('button', { name: /Black/ })
    expect(gatinhoDa(black.querySelector('img'))).toBe('4')
    expect(black.textContent).toContain('Cartão')
  })

  it('extrato: o gatinho da conta ao lado do nome dela', async () => {
    const t = {
      id: 9, accountId: 3, accountNome: 'Black', moeda: 'BRL', categoryId: 2, categoryNome: 'Mercado', categoryIcone: 'carrinho',
      tipo: 'DESPESA', valor: 42.5, descricao: 'Feira', data: '2026-12-10', criadoEm: '2026-12-10T10:00:00', oculta: false,
      transferId: null, installmentPlanId: null, parcelaNumero: null, totalParcelas: null, origem: 'MANUAL',
    } as Transaction
    abrir(
      <ul>
        <TransactionRow t={t} gatinhoDaConta={4} exibir={(v, m) => ({ value: v, currency: m })} onToggleOculta={() => {}} busy={false} />
      </ul>,
    )
    await waitFor(() => {
      const imgs = Array.from(screen.getByRole('listitem').querySelectorAll('img'))
      expect(imgs.map(gatinhoDa)).toContain('4')
    })
    expect(screen.getByRole('listitem').textContent).toContain('Mercado · Black')
  })
})
