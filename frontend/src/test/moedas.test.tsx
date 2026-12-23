// @vitest-environment jsdom
/**
 * Etapa 21c2: uma moeda por vez na tela. Com a conversão desligada (padrão), a Visão
 * geral só mostra a moeda da aba (a não ser o "Você também tem", discreto); as abas
 * R$ | € | US$ só aparecem com mais de uma moeda; moeda nova avisa.
 */
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Account, CardInfo } from '../api/types'
import { ConnectAccountProvider } from '../app/connect/ConnectAccount'
import { AccountsPopover } from '../app/AccountsPopover'
import { MoedaTabs } from '../app/MoedaTabs'
import { ScopeProvider } from '../app/scope'
import { Overview } from '../pages/Overview'
import { polyfillDom, renderWithProviders } from './dom'

const conta = (id: number, nome: string, moeda: Account['moeda'], saldo: number): Account => ({
  id, nome, moeda, tipo: 'CORRENTE', instituicao: null, saldoInicial: saldo, saldoAtual: saldo,
  limite: null, limiteDisponivel: null, diaFechamento: null, diaVencimento: null, gatinho: 2,
})
const cartao = (id: number, nome: string, moeda: CardInfo['moeda']): CardInfo => ({
  id, nome, instituicao: null, moeda, limite: 1000, usado: 100, disponivel: 900, percentualUsado: 10,
  diaFechamento: 3, diaVencimento: 10, saldoAtual: -100, faturaAtual: {
    mes: '2027-01', inicio: '2026-12-04', fim: '2027-01-03', fechamento: '2027-01-03', vencimento: '2027-01-10',
    total: 100, quantidade: 1, status: 'ABERTA', diasAteVencer: 19,
  },
  faturaFechada: null,
})

let contas: Account[]
let pedidos: { path: string; params?: Record<string, unknown> }[]

vi.mock('../api/client', async (original) => ({
  ...(await original<typeof import('../api/client')>()),
  api: vi.fn(async (path: string, opts?: { params?: Record<string, unknown> }) => {
    pedidos.push({ path, params: opts?.params })
    if (path === '/auth/me') return { id: 6, nome: 'Ana Demo', email: 'ana.demo@exemplo.com' }
    if (path === '/accounts') return contas
    if (path === '/cards') return [cartao(11, 'Black', 'BRL'), cartao(12, 'Viagem', 'EUR'), cartao(13, 'Nomad', 'USD')]
    if (path === '/open-finance') return { configurado: false, includeSandbox: false, conexoes: [] }
    if (path === '/cotacoes') return { fonte: 'PTAX', data: '2026-12-17', reaisPor: { BRL: 1, EUR: 6, USD: 5 } }
    // análises: ficam carregando (o que importa aqui é o que a tela monta sozinha e o filtro pedido)
    return new Promise(() => {})
  }),
}))

function abrir(ui = <Overview />) {
  return renderWithProviders(
    <ScopeProvider>
      <ConnectAccountProvider>
        <main>{ui}</main>
      </ConnectAccountProvider>
    </ScopeProvider>,
  )
}

/** Texto da tela, sem o "Você também tem" (o único lugar onde outra moeda pode aparecer, discreta). */
function textoSemOutras(): string {
  const main = screen.getByRole('main').cloneNode(true) as HTMLElement
  for (const p of Array.from(main.querySelectorAll('p'))) if (p.textContent?.startsWith('Você também tem')) p.remove()
  // o card "Suas contas" mostra sempre todas as contas, de todas as moedas (de propósito)
  for (const h of Array.from(main.querySelectorAll('h2'))) if (h.textContent === 'Suas contas') h.closest('section')?.remove()
  return main.textContent ?? ''
}

beforeEach(() => {
  polyfillDom()
  localStorage.clear()
  window.location.hash = '#/panorama'
  pedidos = []
  contas = [conta(1, 'Conta corrente', 'BRL', 16900), conta(2, 'Conta em euro', 'EUR', 1200), conta(3, 'Conta em dólar', 'USD', 250)]
})
afterEach(cleanup)

describe('Uma moeda por vez', () => {
  it('aba R$: nada de € nem US$ na tela; as análises pedem só BRL', async () => {
    abrir()
    expect(await screen.findByText(/Você também tem/)).toBeTruthy()
    await waitFor(() => expect(screen.getAllByRole('listitem').length).toBeGreaterThan(0))
    const texto = textoSemOutras()
    expect(texto).toMatch(/R\$\s16\.900,00/)
    expect(texto).not.toMatch(/€|US\$/)
    const analises = pedidos.filter((p) => p.path.startsWith('/analytics'))
    expect(analises.length).toBeGreaterThan(0)
    for (const p of analises) expect(p.params).toMatchObject({ moeda: 'BRL' })
    for (const p of analises) expect(p.params?.exibir).toBeUndefined()
  })

  it('card "Suas contas": todas as contas, por moeda, com o total de cada grupo, em qualquer aba', async () => {
    abrir()
    const titulo = await screen.findByRole('heading', { name: 'Suas contas' })
    const card = titulo.closest('section') as HTMLElement
    await waitFor(() => expect(within(card).getAllByRole('listitem').length).toBe(3))
    expect(within(card).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Reais', 'Euros', 'Dólares'])
    expect(card.textContent).toMatch(/€\s1\.200,00/)
    expect(card.textContent).toMatch(/US\$\s250,00/)
  })

  it('conversão ligada: nenhum aviso "Tudo em…" na Visão geral; a cotação fica só no ⓘ do Patrimônio', async () => {
    localStorage.setItem('cf.converter', JSON.stringify('BRL'))
    abrir()
    const info = await screen.findByRole('button', { name: 'Como o patrimônio é calculado' })
    await waitFor(() => expect(document.getElementById(info.getAttribute('aria-describedby')!)?.textContent).toMatch(/Convertido pela/))
    expect(screen.queryByText(/Tudo em BRL/)).toBeNull()
  })

  it('card "Suas contas": a conta do filtro em destaque; saldo negativo em vermelho com "−"', async () => {
    contas = [conta(1, 'Conta corrente', 'BRL', 16900), conta(2, 'Conta em euro', 'EUR', -80)]
    localStorage.setItem('cf.conta', JSON.stringify(2))
    abrir()
    const card = (await screen.findByRole('heading', { name: 'Suas contas' })).closest('section') as HTMLElement
    const linha = await waitFor(() => {
      const atual = card.querySelector('li[aria-current="true"]')
      if (!atual) throw new Error('sem destaque')
      return atual as HTMLElement
    })
    expect(linha.textContent).toContain('Conta em euro')
    expect(linha.textContent).toContain('no filtro')
    const negativo = within(linha).getByText(/−€\s80,00/)
    expect(negativo.className).toContain('text-negative')
  })

  it('"ver em €" troca a aba: só euros, cartões em euro, análises em EUR', async () => {
    abrir()
    const tambem = await screen.findByText(/Você também tem/)
    fireEvent.click(within(tambem).getByRole('button', { name: 'ver em €' }))
    await waitFor(() => expect(textoSemOutras()).toMatch(/€\s1\.200,00/))
    const texto = textoSemOutras()
    expect(texto).not.toMatch(/R\$|US\$/)
    expect(screen.getByRole('region', { name: 'Seus cartões' }).textContent).toContain('Viagem')
    expect(screen.getByRole('region', { name: 'Seus cartões' }).textContent).not.toContain('Black')
    await waitFor(() => expect(pedidos.some((p) => p.path.startsWith('/analytics') && p.params?.moeda === 'EUR')).toBe(true))
  })

  it('abas: aparecem com mais de uma moeda, somem com uma só e com a conversão ligada', async () => {
    const { unmount } = abrir(<MoedaTabs />)
    const grupo = await screen.findByRole('radiogroup', { name: 'Moeda da tela' })
    expect(within(grupo).getAllByRole('radio').map((r) => r.textContent)).toEqual(['R$Reais', '€Euros', 'US$Dólares'])
    unmount()

    contas = [conta(1, 'Conta corrente', 'BRL', 16900)]
    const so = abrir(<MoedaTabs />)
    await waitFor(() => expect(pedidos.filter((p) => p.path === '/accounts').length).toBeGreaterThan(1))
    expect(screen.queryByRole('radiogroup', { name: 'Moeda da tela' })).toBeNull()
    so.unmount()

    contas = [conta(1, 'Conta corrente', 'BRL', 16900), conta(2, 'Conta em euro', 'EUR', 1200)]
    localStorage.setItem('cf.converter', JSON.stringify('BRL'))
    abrir(<MoedaTabs />)
    await waitFor(() => expect(pedidos.filter((p) => p.path === '/accounts').length).toBeGreaterThan(2))
    expect(screen.queryByRole('radiogroup', { name: 'Moeda da tela' })).toBeNull()
  })

  it('moeda nova (primeiro OFX em dólar): a aba aparece com o aviso "Primeira conta em dólar"', async () => {
    localStorage.setItem('cf.moedas-conhecidas', JSON.stringify(['BRL', 'EUR']))
    abrir(<MoedaTabs />)
    expect(await screen.findByText('Primeira conta em dólar')).toBeTruthy()
    expect(within(screen.getByRole('radiogroup', { name: 'Moeda da tela' })).getByRole('radio', { name: /Dólares/ })).toBeTruthy()
  })

  it('menu "Suas contas": só a lista por moeda, com total; sem selo de moeda (o grupo já diz a moeda)', async () => {
    const { unmount } = abrir(<AccountsPopover />)
    await waitFor(() => expect(pedidos.some((p) => p.path === '/accounts')).toBe(true))
    fireEvent.click(await screen.findByRole('button', { name: /Contas/ }))
    const painel = await screen.findByRole('dialog', { name: 'Suas contas' })
    expect(within(painel).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Reais', 'Euros', 'Dólares'])
    expect(within(painel).queryByText(/Exibir em|Todas em|Moedas separadas/)).toBeNull()
    expect(within(painel).queryByText('EUR')).toBeNull()
    // escolher uma conta: o botão do topo mostra o nome dela, e dá para voltar a todas
    fireEvent.click(within(painel).getByRole('button', { name: /Conta em euro/ }))
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: /Conta em euro/ }).some((b) => b.hasAttribute('aria-expanded'))).toBe(true),
    )
    expect(within(painel).getByRole('button', { name: 'Ver todas as contas' })).toBeTruthy()
    unmount()

    contas = [conta(1, 'Conta corrente', 'BRL', 16900), conta(4, 'Poupança', 'BRL', 500)]
    localStorage.clear()
    abrir(<AccountsPopover />)
    await waitFor(() => expect(pedidos.filter((p) => p.path === '/accounts').length).toBeGreaterThan(1))
    fireEvent.click(await screen.findByRole('button', { name: /Contas/ }))
    const so = await screen.findByRole('dialog', { name: 'Suas contas' })
    expect(within(so).getByText('Poupança')).toBeTruthy()
    expect(within(so).queryByText('BRL')).toBeNull()
  })
})
