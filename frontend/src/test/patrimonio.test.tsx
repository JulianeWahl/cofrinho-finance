// @vitest-environment jsdom
/**
 * Etapa 19: tela Patrimônio com os números do servidor (total em reais e euros,
 * reserva, por tipo, rendimento × CDI e IPCA, vencimentos), cadastro manual de
 * investimento e escolha da reserva. O "servidor" é um mock de api().
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ScopeProvider } from '../app/scope'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Account, EvolucaoPatrimonio, Investimento, PatrimonioResumo, RendimentoPatrimonio } from '../api/types'
import { ApiError } from '../api/client'
import { ConnectAccountProvider } from '../app/connect/ConnectAccount'
import { ToastProvider } from '../components/ui'
import { PatrimonioPage } from '../pages/PatrimonioPage'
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

const RESUMO: PatrimonioResumo = {
  totalBrl: 72000,
  porMoeda: [
    { moeda: 'BRL', contas: 4000, investido: 50000, total: 54000, emBrl: 54000, variacaoMes: 1250.5 },
    { moeda: 'EUR', contas: 1000, investido: 2000, total: 3000, emBrl: 18000, variacaoMes: null },
  ],
  cotacoes: { fonte: 'PTAX', data: '2026-12-17', reaisPor: { BRL: 1, EUR: 6, USD: 5 } },
  variacaoMes: 1250.5,
  contas: [
    { id: 1, nome: 'Conta corrente', moeda: 'BRL', saldo: 4000, reserva: false },
    { id: 2, nome: 'Conta em euro', moeda: 'EUR', saldo: 1000, reserva: false },
  ],
  porTipo: [
    { tipo: 'RENDA_FIXA', rotulo: 'Renda fixa', moeda: 'BRL', valor: 50000, emBrl: 50000, quantidade: 1 },
    { tipo: 'CONTA_REMUNERADA', rotulo: 'Conta remunerada', moeda: 'EUR', valor: 2000, emBrl: 12000, quantidade: 1 },
  ],
  reserva: { valorBrl: 54000, gastoMensal: 3000, mesesDeGasto: 6, meses: 18, metaMeses: 6, itens: 2 },
  vencimentos: [{ id: 10, nome: 'CDB Banco Exemplo', data: '2027-01-17', dias: 30, moeda: 'BRL', valor: 50000 }],
}

const EVOLUCAO: EvolucaoPatrimonio = {
  investimentosDesde: '2026-12',
  meses: Array.from({ length: 12 }, (_, i) => {
    const mes = `2026-${String(i + 1).padStart(2, '0')}`
    const ultimo = i === 11
    return {
      mes,
      contas: { BRL: 10000, EUR: 1000 },
      investido: ultimo ? { BRL: 50000, EUR: 2000 } : null,
      cotacoes: { EUR: 6, USD: 5 },
      contasEmBrl: 16000,
      investidoEmBrl: ultimo ? 62000 : null,
      totalBrl: ultimo ? 78000 : 16000,
    }
  }),
}

const RENDIMENTO: RendimentoPatrimonio = {
  aplicado: 45000,
  valor: 50000,
  carteira: 11.11,
  cdi: 12.68,
  ipca: 4.5,
  seFosseCdi: 50706.84,
  ipcaAte: '2026-11',
  itens: [
    { id: 10, nome: 'CDB Banco Exemplo', tipoRotulo: 'Renda fixa', desde: '2025-12-17', aplicado: 45000, valor: 50000, rendeu: 11.11, cdi: 12.68, ipca: 4.5 },
  ],
  semDados: 1,
  emOutraMoeda: 1,
  indices: Array.from({ length: 12 }, (_, i) => ({
    mes: `2026-${String(i + 1).padStart(2, '0')}`,
    cdi: (i + 1) * 1.05,
    ipca: i === 11 ? null : (i + 1) * 0.4,
  })),
}

const INVESTIMENTOS: Investimento[] = [
  {
    id: 10, origem: 'PLUGGY', nome: 'CDB Banco Exemplo', tipo: 'RENDA_FIXA', tipoRotulo: 'Renda fixa', moeda: 'BRL',
    valor: 50000, valorAplicado: 45000, dataAplicacao: '2025-12-17', vencimento: '2027-01-17', taxa: '110% do CDI',
    reserva: true, banco: 'Banco Exemplo', atualizadoEm: '2026-12-18T10:00:00Z',
  },
  {
    id: 11, origem: 'MANUAL', nome: 'Conta remunerada', tipo: 'CONTA_REMUNERADA', tipoRotulo: 'Conta remunerada',
    moeda: 'EUR', valor: 2000, valorAplicado: null, dataAplicacao: null, vencimento: null, taxa: null,
    reserva: false, banco: null, atualizadoEm: '2026-12-18T10:00:00Z',
  },
]

const conta = (id: number, nome: string, moeda: Account['moeda'], saldo: number): Account => ({
  id, nome, moeda, tipo: 'CORRENTE', instituicao: null, saldoInicial: saldo, saldoAtual: saldo,
  limite: null, limiteDisponivel: null, diaFechamento: null, diaVencimento: null, gatinho: 2,
})
const CONTAS = [conta(1, 'Conta corrente', 'BRL', 4000), conta(2, 'Conta em euro', 'EUR', 1000)]

function servidor(resumo: PatrimonioResumo = RESUMO) {
  return ({ path, method }: Chamada) => {
    if (method !== 'GET') return resumo
    if (path === '/patrimonio') return resumo
    if (path === '/patrimonio/evolucao') return EVOLUCAO
    if (path === '/patrimonio/rendimento') return RENDIMENTO
    if (path === '/investimentos') return INVESTIMENTOS
    if (path === '/open-finance') return { configurado: false, includeSandbox: false, conexoes: [] }
    if (path === '/accounts') return CONTAS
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
        <ConnectAccountProvider>
          <main>
            <PatrimonioPage />
          </main>
        </ConnectAccountProvider>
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

function digitar(label: string | RegExp, valor: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value: valor } })
}

beforeEach(() => {
  polyfillDom()
  localStorage.clear()
  chamadas = []
  responder = servidor()
})
afterEach(cleanup)

describe('Patrimônio', () => {
  it('mostra os números do servidor, uma moeda por vez, sem violações', async () => {
    abrir()
    // aba R$ (padrão): só reais, grande; o euro discreto embaixo, com atalho para a aba dele
    expect((await screen.findAllByText('R$ 54.000,00')).length).toBeGreaterThan(0)
    const tambem = screen.getByText(/Você também tem/)
    expect(within(tambem).getByText('€ 3.000,00')).toBeTruthy()
    // sem conversão: nenhuma soma convertida
    expect(screen.queryByText('R$ 72.000,00')).toBeNull()
    expect(screen.getByText('cobre 18 meses')).toBeTruthy()
    expect(screen.getByText(/Já chegou na meta/)).toBeTruthy()
    expect(screen.getByText('Renda fixa')).toBeTruthy()
    expect(screen.queryByText('Conta remunerada')).toBeNull()
    expect(await screen.findByText('abaixo do CDI')).toBeTruthy()
    expect(screen.getByText(/1 investimento em reais ficou de fora/)).toBeTruthy()
    expect(screen.getByText(/Investimentos em euro ou dólar não entram/)).toBeTruthy()
    expect(screen.getByText(/a partir de dez\/26/)).toBeTruthy()
    for (const barra of screen.getAllByRole('progressbar')) expect(barra.getAttribute('aria-label')).toBeTruthy()
    // o que vem do banco não tem editar/excluir
    expect(screen.queryByRole('button', { name: 'Editar CDB Banco Exemplo' })).toBeNull()
    await semViolacoes()

    // "ver em €" troca a aba: só euros na tela
    fireEvent.click(within(tambem).getByRole('button', { name: 'ver em €' }))
    expect((await screen.findAllByText('€ 3.000,00')).length).toBeGreaterThan(0)
    expect(screen.getByText(/Você também tem/).textContent).toMatch(/R\$\s54\.000,00/)
    expect(screen.queryByText('Renda fixa')).toBeNull()
    expect(screen.queryByText('cobre 18 meses')).toBeNull()
    expect(screen.queryByText('abaixo do CDI')).toBeNull()
    expect(await screen.findByRole('button', { name: 'Editar Conta remunerada' })).toBeTruthy()
    expect(localStorage.getItem('cf.moeda')).toContain('EUR')
    await semViolacoes()
  })

  it('com "Converter tudo" ligado: soma convertida, dizendo a cotação', async () => {
    localStorage.setItem('cf.converter', JSON.stringify('BRL'))
    abrir()
    expect(await screen.findByText('R$ 72.000,00')).toBeTruthy()
    expect(screen.getAllByText(/PTAX do Banco Central de 17\/12\/2026/).length).toBeGreaterThan(0)
    expect(screen.queryByText(/Você também tem/)).toBeNull()
  })

  it('sem contas nem investimentos (site público): cadastrar à mão ou importar o extrato, sem botão de banco', async () => {
    responder = servidor({ ...RESUMO, contas: [], porTipo: [], vencimentos: [] })
    abrir()
    expect(await screen.findByText('Nada por aqui ainda')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Importar extrato (OFX)' })).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Adicionar investimento' }).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: 'Conectar banco' })).toBeNull()
    await semViolacoes()
  })

  it('adicionar investimento pede valor aplicado e data juntos', async () => {
    abrir()
    await screen.findByText(/Você também tem/)
    fireEvent.click(screen.getAllByRole('button', { name: 'Adicionar investimento' })[0])
    const dialogo = await screen.findByRole('dialog', { name: 'Adicionar investimento' })
    digitar('Nome', 'Tesouro IPCA 2035')
    fireEvent.click(within(dialogo).getByRole('button', { name: /^Tipo/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Tesouro Direto' }))
    digitar('Quanto vale hoje', '12.345,67')
    digitar('Valor aplicado', '10.000,00')
    expect(within(dialogo).getByText(/preencha o valor aplicado e a data juntos/)).toBeTruthy()
    digitar('Data da aplicação', '2025-06-01')
    digitar(/Vencimento/, '2035-05-15')
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Adicionar' }))

    await waitFor(() => expect(chamadas.some((c) => c.method === 'POST')).toBe(true))
    expect(chamadas.find((c) => c.method === 'POST')).toEqual({
      path: '/investimentos',
      method: 'POST',
      body: {
        nome: 'Tesouro IPCA 2035',
        tipo: 'TESOURO',
        moeda: 'BRL',
        valor: 12345.67,
        valorAplicado: 10000,
        dataAplicacao: '2025-06-01',
        vencimento: '2035-05-15',
        taxa: null,
      },
    })
  })

  it('escolher a reserva manda as contas, os investimentos e a meta', async () => {
    abrir()
    await screen.findByText(/Você também tem/)
    fireEvent.click(screen.getByRole('button', { name: 'Ajustar' }))
    const dialogo = await screen.findByRole('dialog', { name: 'Reserva de emergência' })
    // o CDB já vinha marcado; marca a conta corrente e tira o CDB
    fireEvent.click(within(dialogo).getByRole('checkbox', { name: /Conta corrente/ }))
    fireEvent.click(within(dialogo).getByRole('checkbox', { name: /CDB Banco Exemplo/ }))
    digitar(/Meta em meses/, '12')
    await semViolacoes()
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Salvar' }))

    await waitFor(() => expect(chamadas.some((c) => c.method === 'PUT')).toBe(true))
    expect(chamadas.find((c) => c.method === 'PUT')).toEqual({
      path: '/patrimonio/reserva',
      method: 'PUT',
      body: { metaMeses: 12, contaIds: [1], investimentoIds: [] },
    })
  })
})
