// @vitest-environment jsdom
/**
 * OFX no site: fatura que cria o cartão (pede limite e datas), transferências e parcelas na prévia,
 * saldo do banco × Cofrinho com "Ajustar saldo", assinaturas encontradas, o cartão vazio do
 * Panorama e "Apagar todos os meus lançamentos e contas" (só com APAGAR).
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Account, ItemPrevia, PreviaImportacao, ResultadoImportacao } from '../api/types'
import { ConnectAccountProvider } from '../app/connect/ConnectAccount'
import { ScopeProvider } from '../app/scope'
import { CartaoVazio } from '../components/fancy/FlipCard'
import { rotuloDaParcela } from '../lib/importacao'
import { ConfigPage } from '../pages/ConfigPage'
import { ImportPage } from '../pages/ImportPage'
import { polyfillDom, renderWithProviders } from './dom'

type Chamada = { path: string; method: string; body: Record<string, unknown> }
let chamadas: Chamada[] = []
let contas: Account[] = []
let previaAtual: PreviaImportacao

const ITEM: ItemPrevia = {
  idExterno: 'ofx:c1',
  data: '2026-10-18',
  valor: 54.99,
  tipo: 'DESPESA',
  descricao: 'LOJA DEMO PARC 01/03 CIDADE BR',
  categoryId: 7,
  categoryNome: 'Compras',
  categoryIcone: null,
  motivo: 'PADRAO',
  status: 'NOVO',
  parecido: null,
  oculta: false,
  descricaoOriginal: null,
  transferencia: null,
  outroLado: null,
  parcela: { numero: 1, total: 3, base: 'LOJA DEMO CIDADE BR', dataCompra: '2026-10-18', prevista: false },
}

const PAGAMENTO: ItemPrevia = {
  ...ITEM,
  idExterno: 'ofx:c3',
  data: '2026-10-28',
  valor: 300,
  tipo: 'RECEITA',
  descricao: 'PGTO DEBITO CONTA',
  categoryId: 20,
  categoryNome: 'Outros',
  oculta: true,
  transferencia: 'Pagamento da fatura',
  outroLado: { id: 99, accountId: 1, accountNome: 'Conta Demo', data: '2026-10-28' },
  parcela: null,
}

const PREVIA: PreviaImportacao = {
  accountId: null,
  accountNome: 'Cartao Demo Visa',
  novaConta: {
    nome: 'Cartao Demo Visa',
    moeda: 'BRL',
    saldoInicial: -300,
    instituicao: 'Banco Ficticio',
    chaveOfx: 'CC:BANCOFICTICIO',
    tipo: 'CARTAO',
    limite: null,
    diaFechamento: 18,
    diaVencimento: 28,
  },
  moeda: 'BRL',
  cartao: true,
  arquivo: {
    banco: 'Banco Ficticio', conta: null, chave: 'CC:BANCOFICTICIO', moeda: 'BRL', cartao: true,
    inicio: '2026-10-18', fim: '2026-11-01', saldoBanco: -134.99, saldoEm: '2026-11-28',
  },
  avisos: [],
  saldoCofrinho: null,
  resumo: { novos: 2, jaImportados: 0, parecidos: 0, entradas: 0, saidas: 54.99 },
  itens: [PAGAMENTO, ITEM],
}

const RESULTADO: ResultadoImportacao = {
  importadas: 2, jaExistiam: 0, assinaturasLigadas: 0, accountId: 5, accountNome: 'Conta Demo', moeda: 'BRL',
  cartao: false, transferencias: 1, parcelamentos: 1, saldoBanco: 643.6, saldoEm: '2026-10-31', saldoCofrinho: 143.6,
  assinaturas: [
    {
      id: 31, descricao: 'NETFLIX.COM', valor: 39.9, valorMensal: 39.9, moeda: 'BRL', accountId: 5, accountNome: 'Conta Demo',
      categoryId: 9, categoryNome: 'Assinaturas', categoryIcone: null, periodicidade: 'MENSAL', proximaCobranca: '2026-12-05',
      diasAteCobranca: 12, pagamentos: 2, ultimaCobranca: '2026-11-05', totalPago: 79.8, detectada: true, ativo: true,
      ignorada: false,
    },
  ] as unknown as ResultadoImportacao['assinaturas'],
}

vi.mock('../api/client', async (original) => ({
  ...(await original<typeof import('../api/client')>()),
  api: vi.fn(async (path: string, opts?: { method?: string; body?: unknown }) => {
    const c = { path, method: opts?.method ?? 'GET', body: (opts?.body ?? {}) as Record<string, unknown> }
    chamadas.push(c)
    if (path === '/open-finance') return { configurado: false, includeSandbox: false, conexoes: [] }
    if (path === '/accounts') return contas
    if (path === '/imports/ofx/preview') return structuredClone(previaAtual)
    if (path === '/imports/ofx/confirm') return structuredClone(RESULTADO)
    if (path === '/imports/ajustar-saldo') return { ajuste: 500, saldo: 643.6 }
    if (path === '/accounts/apagar-tudo') return { contas: 1 }
    if (path.startsWith('/categories')) return []
    return {}
  }),
}))

const CONTA = {
  id: 1, nome: 'Conta Demo', tipo: 'CORRENTE', moeda: 'BRL', saldoInicial: 0, saldoAtual: 0, ativa: true, gatinho: 2,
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
  chamadas = []
  contas = [CONTA]
  previaAtual = PREVIA
})
afterEach(() => cleanup())

describe('fatura de cartão pelo OFX', () => {
  it('pede limite e datas, mostra transferência e parcela, e envia tudo', async () => {
    montar(<ImportPage />)
    const input = await screen.findByLabelText('Arquivo OFX')
    fireEvent.change(input, { target: { files: [new File(['<OFX>'], 'CARTAO_DEMO_VISA-Nov_26.ofx')] } })

    expect(await screen.findByText(/Esta é a fatura de um cartão/)).toBeTruthy()
    expect(screen.getByText('Transferência · Pagamento da fatura com Conta Demo')).toBeTruthy()
    expect(screen.getByText('Parcela 1 de 3 · prevê as próximas')).toBeTruthy()
    // dias sugeridos pela fatura; sem o limite, não dá para importar
    expect((screen.getByLabelText(/Dia do fechamento/) as HTMLInputElement).value).toBe('18')
    expect((screen.getByLabelText(/Dia do vencimento/) as HTMLInputElement).value).toBe('28')
    const importar = screen.getByRole('button', { name: /Importar 2 lançamentos/ }) as HTMLButtonElement
    expect(importar.disabled).toBe(true)
    fireEvent.change(screen.getByLabelText(/Limite do cartão/), { target: { value: '500000' } })
    await waitFor(() => expect(importar.disabled).toBe(false))
    await semViolacoes()

    fireEvent.click(importar)
    await screen.findByText('2 lançamentos importados')
    const confirmar = chamadas.find((c) => c.path === '/imports/ofx/confirm')!
    const nova = confirmar.body.novaConta as Record<string, unknown>
    expect(nova).toMatchObject({ tipo: 'CARTAO', limite: 5000, diaFechamento: 18, diaVencimento: 28 })
    const itens = confirmar.body.itens as Record<string, unknown>[]
    expect(itens.find((i) => i.idExterno === 'ofx:c3')).toMatchObject({ outroLadoId: 99, oculta: true })
    expect(itens.find((i) => i.idExterno === 'ofx:c1')).toMatchObject({
      parcela: { numero: 1, total: 3, base: 'LOJA DEMO CIDADE BR', dataCompra: '2026-10-18' },
    })
    expect(confirmar.body.saldoBanco).toBe(-134.99)

    // resultado: transferência, parcelamento, saldo do banco × Cofrinho e assinaturas
    expect(screen.getByText(/1 virou transferência entre suas contas/)).toBeTruthy()
    expect(screen.getByText(/o banco diz/)).toBeTruthy()
    expect(screen.getByText('Encontrei 1 possível assinatura')).toBeTruthy()
    await semViolacoes()
    fireEvent.click(screen.getByRole('button', { name: 'Ajustar saldo' }))
    expect(await screen.findByText(/Saldo ajustado/)).toBeTruthy()
    expect(chamadas.find((c) => c.path === '/imports/ajustar-saldo')!.body).toMatchObject({
      accountId: 5, saldoBanco: 643.6, data: '2026-10-31',
    })
    fireEvent.click(screen.getByRole('button', { name: 'Não é' }))
    expect(await screen.findByText('Não é assinatura')).toBeTruthy()
    expect(chamadas.some((c) => c.path === '/subscriptions/31/ignorada' && c.method === 'PATCH')).toBe(true)
  })

  it('rótulo da parcela', () => {
    expect(rotuloDaParcela({ numero: 2, total: 3, base: 'x', dataCompra: '2026-10-18', prevista: true })).toBe(
      'Parcela 2 de 3 · já prevista',
    )
    expect(rotuloDaParcela({ numero: 3, total: 3, base: 'x', dataCompra: '2026-10-18', prevista: false })).toBe('Parcela 3 de 3')
  })
})

describe('possível duplicado e Pix para outra pessoa', () => {
  const linha = (id: string, descricao: string, valor: number, data: string, extra: Partial<ItemPrevia> = {}): ItemPrevia => ({
    ...ITEM, idExterno: id, descricao, valor, data, categoryId: 7, parcela: null, ...extra,
  })
  const CONTA_PREVIA: PreviaImportacao = {
    ...PREVIA,
    accountId: 1,
    accountNome: 'Conta Demo',
    novaConta: null,
    cartao: false,
    arquivo: { ...PREVIA.arquivo!, chave: '999:55555-5', cartao: false, saldoBanco: null, saldoEm: null },
    resumo: { novos: 3, jaImportados: 0, parecidos: 1, entradas: 0, saidas: 57 },
    itens: [
      linha('ofx:5008', 'COMPRA COM CARTAO - 11/11 07:40 PADARIA DEMO', 12, '2026-11-11', {
        status: 'PARECIDO', parecido: { id: 77, descricao: 'Padaria', data: '2026-11-11', origem: 'MANUAL' },
      }),
      linha('ofx:5006', 'COMPRA COM CARTAO - 10/11 08:00 CAFE DEMO', 8.5, '2026-11-10'),
      linha('ofx:5007', 'COMPRA COM CARTAO - 10/11 08:05 CAFE DEMO', 8.5, '2026-11-10'),
      linha('ofx:5001', 'PIX - ENVIADO - 05/11 10:00 Bruno Demo', 40, '2026-11-05'),
    ],
  }

  it('vem desmarcado com a data do que já existe, e entra só se a pessoa marcar', async () => {
    previaAtual = CONTA_PREVIA
    montar(<ImportPage />)
    fireEvent.change(await screen.findByLabelText('Arquivo OFX'), { target: { files: [new File(['<OFX>'], 'extrato.ofx')] } })

    expect(await screen.findByText('Possível duplicado')).toBeTruthy()
    expect(screen.getByText('já existe um lançamento igual em 11/11')).toBeTruthy()
    expect(screen.getByText('1 possível duplicado')).toBeTruthy()
    const caixa = (nome: string) => screen.getByLabelText(`Importar ${nome}`) as HTMLInputElement
    const padaria = caixa('COMPRA COM CARTAO - 11/11 07:40 PADARIA DEMO')
    expect(padaria.checked).toBe(false)
    // os dois cafés iguais no mesmo dia são compras reais e vêm marcados
    expect(caixa('COMPRA COM CARTAO - 10/11 08:00 CAFE DEMO').checked).toBe(true)
    expect(caixa('COMPRA COM CARTAO - 10/11 08:05 CAFE DEMO').checked).toBe(true)
    // Pix para outra pessoa conta como gasto: não vem como transferência
    expect(screen.queryByText(/Transferência ·/)).toBeNull()

    // "selecionar todos os novos" não marca o possível duplicado
    const todos = screen.getByLabelText('Selecionar todos os novos') as HTMLInputElement
    fireEvent.click(todos)
    fireEvent.click(todos)
    expect(padaria.checked).toBe(false)
    expect(screen.getByRole('button', { name: /Importar 3 lançamentos/ })).toBeTruthy()
    await semViolacoes()

    fireEvent.click(padaria)
    fireEvent.click(screen.getByRole('button', { name: /Importar 4 lançamentos/ }))
    await screen.findByText('2 lançamentos importados')
    const itens = chamadas.find((c) => c.path === '/imports/ofx/confirm')!.body.itens as Record<string, unknown>[]
    expect(itens.map((i) => i.idExterno).sort()).toEqual(['ofx:5001', 'ofx:5006', 'ofx:5007', 'ofx:5008'])
    expect(itens.find((i) => i.idExterno === 'ofx:5001')).toMatchObject({ oculta: false })
  })
})

describe('Panorama sem cartão', () => {
  it('mostra o cartão vazio com o convite', () => {
    render(<CartaoVazio />)
    expect(screen.getByRole('img', { name: 'Importe a fatura (OFX) ou cadastre seu cartão' })).toBeTruthy()
  })
})

describe('Apagar todos os meus lançamentos e contas', () => {
  it('só apaga depois de digitar APAGAR', async () => {
    window.location.hash = '#/config?secao=contas'
    montar(<ConfigPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Apagar todos os meus lançamentos e contas' }))
    const apagar = screen.getByRole('button', { name: 'Apagar tudo' }) as HTMLButtonElement
    expect(apagar.disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('Digite APAGAR para confirmar'), { target: { value: 'apagar' } })
    expect(apagar.disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('Digite APAGAR para confirmar'), { target: { value: 'APAGAR' } })
    expect(apagar.disabled).toBe(false)
    await semViolacoes()
    fireEvent.click(apagar)
    await waitFor(() =>
      expect(chamadas.find((c) => c.path === '/accounts/apagar-tudo')?.body).toEqual({ confirmacao: 'APAGAR' }),
    )
  })
})
