// @vitest-environment jsdom
/**
 * Etapa 21c: todos os cartões no Panorama, um por vez, com setas e teclado; cada um
 * com o nome de verdade, o banco, a fatura na moeda do cartão, o vencimento e o limite.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { CardInfo, InvoiceSummary } from '../api/types'
import { CardsCarousel } from '../components/overview/CardsCarousel'
import { polyfillDom } from './dom'

vi.mock('../api/client', async (original) => ({
  ...(await original<typeof import('../api/client')>()),
  api: vi.fn(async () => ({ fonte: 'PTAX', data: '2026-12-17', reaisPor: { BRL: 1, EUR: 6, USD: 5 } })),
}))

const fatura = (total: number): InvoiceSummary => ({
  mes: '2027-01', inicio: '2026-12-04', fim: '2027-01-03', fechamento: '2027-01-03', vencimento: '2027-01-10',
  total, quantidade: 3, status: 'ABERTA', diasAteVencer: 19,
})
const cartao = (id: number, nome: string, instituicao: string | null, moeda: CardInfo['moeda'], total: number, limite: number): CardInfo => ({
  id, nome, instituicao, moeda, limite, usado: total, disponivel: limite - total, percentualUsado: (total / limite) * 100,
  diaFechamento: 3, diaVencimento: 10, saldoAtual: -total, faturaAtual: fatura(total), faturaFechada: null,
})
const CARTOES = [
  cartao(1, 'Roxinho', 'Nubank', 'BRL', 1234.5, 8000),
  cartao(2, 'Viagem', 'Wise', 'EUR', 210, 2000),
  cartao(3, 'Inter Black', null, 'USD', 99.9, 1500),
]

function abrir(cards = CARTOES) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <main>
        <CardsCarousel cards={cards} />
      </main>
    </QueryClientProvider>,
  )
}

beforeEach(() => polyfillDom())
afterEach(cleanup)

describe('Carrossel de cartões', () => {
  it('cada cartão com nome, banco, fatura na moeda dele, vencimento e limite; sem violações', async () => {
    abrir()
    const slides = screen.getAllByRole('listitem')
    expect(slides).toHaveLength(3)
    const primeiro = within(slides[0]).getByRole('button')
    expect(primeiro.getAttribute('aria-label')).toMatch(/Roxinho, Nubank: fatura de R\$\s1\.234,50, vence 10 \/ 01, limite de R\$\s8\.000,00/)
    expect(within(slides[1]).getByRole('button').getAttribute('aria-label')).toMatch(/Viagem, Wise: fatura de €\s210,00.*limite de €\s2\.000,00/)
    // sem banco informado: reconhece pelo nome; nunca "COFRINHO" nem "CARTÃO"
    expect(within(slides[2]).getByText('INTER')).toBeTruthy()
    expect(within(slides[2]).getByRole('button').getAttribute('aria-label')).toMatch(/US\$\s99,90/)
    expect(screen.queryByText('COFRINHO')).toBeNull()
    const r = await axe.run(document.body, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      rules: { 'color-contrast': { enabled: false } },
    })
    expect(r.violations.map((v) => v.id)).toEqual([])
  })

  it('setas e teclado andam de um em um, sem passar das pontas', () => {
    abrir()
    const anterior = screen.getByRole('button', { name: 'Cartão anterior' }) as HTMLButtonElement
    const proximo = screen.getByRole('button', { name: 'Próximo cartão' }) as HTMLButtonElement
    expect(screen.getByText('1 de 3')).toBeTruthy()
    expect(anterior.disabled).toBe(true)
    fireEvent.click(proximo)
    expect(screen.getByText('2 de 3')).toBeTruthy()
    const regiao = screen.getByRole('region', { name: 'Seus cartões' })
    fireEvent.keyDown(regiao, { key: 'ArrowRight' })
    expect(screen.getByText('3 de 3')).toBeTruthy()
    expect(proximo.disabled).toBe(true)
    fireEvent.keyDown(regiao, { key: 'ArrowRight' })
    expect(screen.getByText('3 de 3')).toBeTruthy()
    fireEvent.keyDown(regiao, { key: 'Home' })
    expect(screen.getByText('1 de 3')).toBeTruthy()
  })

  it('um cartão só: sem setas', () => {
    abrir([CARTOES[0]])
    expect(screen.queryByRole('button', { name: 'Próximo cartão' })).toBeNull()
  })
})
