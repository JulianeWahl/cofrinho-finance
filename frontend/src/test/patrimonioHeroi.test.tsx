// @vitest-environment jsdom
/**
 * O card do Patrimônio no topo do Panorama é a exceção à regra "card não estica": tem
 * sempre a altura da coluna de avisos ao lado, com o conteúdo centralizado. O valor fica
 * numa linha só (valor-heroi) e, com outra moeda e a conversão desligada, embaixo dele
 * vem "Você também tem € … · ver em €". Este teste existe para isso não regredir de novo.
 */
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Account } from '../api/types'
import { ConnectAccountProvider } from '../app/connect/ConnectAccount'
import { ScopeProvider } from '../app/scope'
import { Overview } from '../pages/Overview'
import { polyfillDom, renderWithProviders } from './dom'

const conta = (id: number, nome: string, moeda: Account['moeda'], saldo: number): Account => ({
  id, nome, moeda, tipo: 'CORRENTE', instituicao: null, saldoInicial: saldo, saldoAtual: saldo,
  limite: null, limiteDisponivel: null, diaFechamento: null, diaVencimento: null, gatinho: 2,
})

let contas: Account[]

vi.mock('../api/client', async (original) => ({
  ...(await original<typeof import('../api/client')>()),
  api: vi.fn(async (path: string) => {
    if (path === '/auth/me') return { id: 6, nome: 'Ana Demo', email: 'ana.demo@exemplo.com' }
    if (path === '/accounts') return contas
    if (path === '/cards') return []
    if (path === '/open-finance') return { configurado: false, includeSandbox: false, conexoes: [] }
    if (path === '/cotacoes') return { fonte: 'PTAX', data: '2026-12-17', reaisPor: { BRL: 1, EUR: 6, USD: 5 } }
    return new Promise(() => {})
  }),
}))

function abrir() {
  return renderWithProviders(
    <ScopeProvider>
      <ConnectAccountProvider>
        <main>
          <Overview />
        </main>
      </ConnectAccountProvider>
    </ScopeProvider>,
  )
}

const heroi = async () => (await screen.findByRole('region', { name: /Patrimônio/ })) as HTMLElement

beforeEach(() => {
  polyfillDom()
  localStorage.clear()
  window.location.hash = '#/panorama'
  contas = [conta(1, 'Conta corrente', 'BRL', 21495.1), conta(2, 'Conta em euro', 'EUR', 8398.48)]
})
afterEach(cleanup)

describe('Card do Patrimônio no Panorama', () => {
  it('tem a altura da coluna de avisos: a linha estica e o card ocupa a altura toda, centralizado', async () => {
    abrir()
    const card = await heroi()
    const linha = card.closest('[data-linha="heroi"]') as HTMLElement
    expect(linha).toBeTruthy()
    expect(linha.className).toContain('lg:items-stretch')
    expect(linha.className).not.toContain('items-start')
    // o card é o primeiro item da linha, ao lado da coluna de avisos
    expect(linha.children).toHaveLength(2)
    expect(linha.children[0].contains(card)).toBe(true)
    expect(card.className.split(' ')).toEqual(expect.arrayContaining(['h-full', 'flex', 'flex-col', 'justify-center']))
  })

  it('o valor é o herói da tela, numa linha só (o tamanho acompanha a largura do card)', async () => {
    abrir()
    const card = await heroi()
    const valor = await waitFor(() => within(card).getByText(/R\$\s21\.495,10/).closest('p') as HTMLElement)
    expect(valor.className).toContain('valor-heroi')
    expect(valor.style.getPropertyValue('--digitos')).toBe(String('R$ 21.495,10'.length))
    expect(card.className).toContain('@container')
    // sem tamanho fixo da escala: quem manda é o valor-heroi (nowrap, de h1 a 4rem, no index.css)
    expect(valor.className).not.toMatch(/text-(display|hero)/)
  })

  it('com outra moeda e a conversão desligada: "Você também tem € … · ver em €" logo embaixo do valor', async () => {
    abrir()
    const card = await heroi()
    const tambem = await within(card).findByText(/Você também tem/)
    expect(tambem.textContent).toMatch(/Você também tem €\s8\.398,48 · ver em €/)
    expect(within(tambem).getByRole('button', { name: 'ver em €' })).toBeTruthy()
    const valor = within(card).getByText(/R\$\s21\.495,10/).closest('p') as HTMLElement
    expect(valor.nextElementSibling).toBe(tambem)
  })

  it('só uma moeda: sem a linha; conversão ligada: a linha dá lugar ao "inclui"', async () => {
    contas = [conta(1, 'Conta corrente', 'BRL', 21495.1)]
    const { unmount } = abrir()
    const so = await heroi()
    await within(so).findByText(/R\$\s21\.495,10/)
    expect(within(so).queryByText(/Você também tem/)).toBeNull()
    unmount()

    contas = [conta(1, 'Conta corrente', 'BRL', 21495.1), conta(2, 'Conta em euro', 'EUR', 8398.48)]
    localStorage.setItem('cf.converter', JSON.stringify('BRL'))
    abrir()
    const convertido = await heroi()
    await within(convertido).findByText(/inclui/)
    expect(within(convertido).queryByText(/Você também tem/)).toBeNull()
  })
})
