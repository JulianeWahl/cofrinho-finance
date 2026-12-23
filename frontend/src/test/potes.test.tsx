// @vitest-environment jsdom
/**
 * Etapa 20: Potes com os números do servidor (meta, progresso, prazo, quanto guardar
 * por mês), pote Reserva ligado ao Patrimônio, guardar/retirar e o histórico.
 * O "servidor" é um mock de api().
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ScopeProvider } from '../app/scope'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { MovimentoPote, Pote, PoteMovimentado } from '../api/types'
import { ApiError } from '../api/client'
import { ToastProvider } from '../components/ui'
import { PotesPage } from '../pages/PotesPage'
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

const RESERVA: Pote = {
  id: 1, tipo: 'RESERVA', nome: 'Reserva de emergência', icone: 'dinheiro', cor: 'verde', moeda: 'BRL',
  meta: 18000, guardado: 12000, percentual: 66.7, falta: 6000, prazo: null, meses: null, porMes: null,
  situacao: 'SEM_PRAZO', concluidoEm: null,
}
const VIAGEM: Pote = {
  id: 2, tipo: 'COMUM', nome: 'Viagem a Lisboa', icone: 'aviao', cor: 'turquesa', moeda: 'EUR',
  meta: 3000, guardado: 1200, percentual: 40, falta: 1800, prazo: '2027-06', meses: 6, porMes: 300,
  situacao: 'GUARDAR', concluidoEm: null,
}
const NOTEBOOK: Pote = {
  id: 3, tipo: 'COMUM', nome: 'Notebook', icone: 'notebook', cor: 'roxo', moeda: 'BRL',
  meta: 5000, guardado: 5000, percentual: 100, falta: 0, prazo: '2027-03', meses: 3, porMes: 0,
  situacao: 'COMPLETO', concluidoEm: '2026-12-10T12:00:00Z',
}
const MOVS: MovimentoPote[] = [
  { id: 20, valor: 200, origem: 'TELEGRAM', descricao: null, data: '2026-12-15', criadoEm: '2026-12-15T10:00:00Z' },
  { id: 21, valor: 1000, origem: 'APP', descricao: '13º salário', data: '2026-12-01', criadoEm: '2026-12-01T10:00:00Z' },
]

function servidor(potes: Pote[] = [RESERVA, VIAGEM, NOTEBOOK]) {
  return ({ path, method }: Chamada): unknown => {
    if (method === 'POST' && path === '/potes/2/movimentos') {
      const r: PoteMovimentado = { pote: { ...VIAGEM, guardado: 1400 }, movimento: { ...MOVS[0], id: 22, origem: 'APP' }, chegouNaMeta: false }
      return r
    }
    if (method !== 'GET') return potes[0]
    if (path === '/potes') return potes
    if (path === '/potes/2/movimentos') return MOVS
    if (path === '/accounts') return []
    if (path === '/cotacoes') return { fonte: 'PTAX', data: '2026-12-17', reaisPor: { BRL: 1, EUR: 6, USD: 5 } }
    throw new ApiError(404, 'não existe')
  }
}

function abrir() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <ScopeProvider>
      <ToastProvider>
        <main>
          <PotesPage />
        </main>
      </ToastProvider>
      </ScopeProvider>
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

beforeEach(() => {
  polyfillDom()
  localStorage.clear()
  chamadas = []
  responder = servidor()
})
afterEach(cleanup)

describe('Potes', () => {
  it('mostra meta, progresso e quanto guardar por mês, sem violações', async () => {
    abrir()
    expect(await screen.findByRole('heading', { name: 'Viagem a Lisboa' })).toBeTruthy()
    expect(screen.getByText('Meta batida.')).toBeTruthy()
    expect(screen.getByText(/faltam/)).toBeTruthy()
    expect(screen.getByRole('progressbar', { name: 'Viagem a Lisboa: 40% da meta' })).toBeTruthy()
    // o pote Reserva leva ao Patrimônio e não tem guardar/retirar
    expect(screen.getByRole('link', { name: 'Ver no Patrimônio' }).getAttribute('href')).toBe('#/patrimonio')
    expect(screen.getAllByRole('button', { name: 'Guardar' })).toHaveLength(2)
    // com Reserva já criada, não oferece de novo
    expect(screen.queryByRole('button', { name: 'Criar pote Reserva' })).toBeNull()
    await semViolacoes()
  })

  it('sem potes: convida a criar e a acompanhar a reserva', async () => {
    responder = servidor([])
    abrir()
    expect(await screen.findByText('Nenhum pote ainda')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Acompanhar a reserva' }))
    const dialogo = await screen.findByRole('dialog', { name: 'Pote Reserva' })
    expect(within(dialogo).queryByLabelText('Meta')).toBeNull()
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Criar pote' }))
    await waitFor(() => expect(chamadas.some((c) => c.method === 'POST')).toBe(true))
    expect(chamadas.find((c) => c.method === 'POST')?.body).toMatchObject({ tipo: 'RESERVA', moeda: 'BRL', meta: null, icone: 'dinheiro' })
  })

  it('retirar manda o valor negativo; o histórico mostra o que veio do bot', async () => {
    abrir()
    await screen.findByRole('heading', { name: 'Viagem a Lisboa' })
    const cartao = screen.getByRole('heading', { name: 'Viagem a Lisboa' }).closest('li')!
    fireEvent.click(within(cartao).getByRole('button', { name: 'Histórico' }))
    expect(await within(cartao).findByText('13º salário')).toBeTruthy()
    expect(within(cartao).getByText(/pelo bot/)).toBeTruthy()

    fireEvent.click(within(cartao).getByRole('button', { name: 'Retirar' }))
    const dialogo = await screen.findByRole('dialog', { name: 'Viagem a Lisboa' })
    fireEvent.change(within(dialogo).getByLabelText('Valor (EUR)'), { target: { value: '50,00' } })
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Retirar' }))
    await waitFor(() => expect(chamadas.some((c) => c.method === 'POST')).toBe(true))
    expect(chamadas.find((c) => c.method === 'POST')).toMatchObject({ path: '/potes/2/movimentos', body: { valor: -50, descricao: null } })
    await semViolacoes()
  })

  it('novo pote com meta inválida não chama o servidor', async () => {
    abrir()
    await screen.findByRole('heading', { name: 'Viagem a Lisboa' })
    fireEvent.click(screen.getByRole('button', { name: 'Novo pote' }))
    const dialogo = await screen.findByRole('dialog', { name: 'Novo pote' })
    fireEvent.change(within(dialogo).getByLabelText('Nome'), { target: { value: 'Carro' } })
    // letras nem entram no campo de valor (a máscara só aceita números)
    fireEvent.change(within(dialogo).getByLabelText('Meta'), { target: { value: 'abc' } })
    expect((within(dialogo).getByLabelText('Meta') as HTMLInputElement).value).toBe('')
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Criar pote' }))
    expect(chamadas.some((c) => c.method === 'POST')).toBe(false)
    await semViolacoes()
  })
})
