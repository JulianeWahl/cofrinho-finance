import { describe, expect, it } from 'vitest'

import type { ItemPrevia, Transaction } from '../api/types'
import { quandoCobra } from './assinaturas'
import { gastoDoDia, groupByDay } from './extrato'
import { moverNaGrade } from './grade'
import { estadoDaLinha } from './importacao'

function t(parcial: Partial<Transaction>): Transaction {
  return {
    id: 1,
    accountId: 1,
    accountNome: 'Conta',
    moeda: 'BRL',
    categoryId: null,
    categoryNome: null,
    categoryIcone: null,
    tipo: 'DESPESA',
    valor: 10,
    descricao: null,
    data: '2026-12-10',
    criadoEm: '2026-12-10T10:00:00',
    oculta: false,
    transferId: null,
    installmentPlanId: null,
    parcelaNumero: null,
    totalParcelas: null,
    origem: 'MANUAL',
    ...parcial,
  }
}

describe('extrato', () => {
  it('agrupa por dia mantendo a ordem da API', () => {
    const grupos = groupByDay([
      t({ id: 1, data: '2026-12-10' }),
      t({ id: 2, data: '2026-12-10' }),
      t({ id: 3, data: '2026-12-09' }),
    ])
    expect(grupos.map(([d, ts]) => [d, ts.map((x) => x.id)])).toEqual([
      ['2026-12-10', [1, 2]],
      ['2026-12-09', [3]],
    ])
  })

  it('total do dia soma só despesas: sem receita, transferência ou oculta', () => {
    const ts = [
      t({ valor: 10 }),
      t({ valor: 5 }),
      t({ valor: 100, tipo: 'RECEITA' }),
      t({ valor: 50, transferId: 'abc' }),
      t({ valor: 70, oculta: true }),
    ]
    expect(gastoDoDia(ts, (x) => x.valor)).toBe(15)
    expect(gastoDoDia(ts, (x) => x.valor * 2)).toBe(30)
    expect(gastoDoDia([], (x) => x.valor)).toBe(0)
  })
})

describe('quandoCobra', () => {
  it('escreve quando a cobrança cai, sempre com a data', () => {
    expect(quandoCobra(-2, '2026-12-14')).toBe('atrasada · 14/12')
    expect(quandoCobra(0, '2026-12-16')).toBe('hoje · 16/12')
    expect(quandoCobra(1, '2026-12-17')).toBe('amanhã · 17/12')
    expect(quandoCobra(3, '2026-12-19')).toBe('em 3 dias · 19/12')
  })
})

describe('moverNaGrade (8 colunas, 20 itens)', () => {
  const mover = (i: number, k: string) => moverNaGrade(i, k, 20, 8)
  it('←/→ andam um e dão a volta', () => {
    expect(mover(0, 'ArrowRight')).toBe(1)
    expect(mover(19, 'ArrowRight')).toBe(0)
    expect(mover(0, 'ArrowLeft')).toBe(19)
  })
  it('↑/↓ andam uma linha e param na borda', () => {
    expect(mover(2, 'ArrowDown')).toBe(10)
    expect(mover(15, 'ArrowDown')).toBe(15)
    expect(mover(10, 'ArrowUp')).toBe(2)
    expect(mover(3, 'ArrowUp')).toBe(3)
  })
  it('Home/End e outras teclas', () => {
    expect(mover(7, 'Home')).toBe(0)
    expect(mover(7, 'End')).toBe(19)
    expect(mover(7, 'a')).toBeNull()
    expect(moverNaGrade(0, 'ArrowRight', 0, 8)).toBeNull()
  })
})

describe('estadoDaLinha', () => {
  const item = (parcial: Partial<ItemPrevia>): ItemPrevia => ({
    descricaoOriginal: null,
    transferencia: null,
    outroLado: null,
    parcela: null,
    idExterno: 'x',
    data: '2026-12-10',
    valor: 10,
    tipo: 'DESPESA',
    descricao: 'Mercado',
    categoryId: null,
    categoryNome: null,
    categoryIcone: null,
    motivo: 'PADRAO',
    status: 'NOVO',
    parecido: null,
    oculta: false,
    ...parcial,
  })

  it('novo, já importado e parecido têm texto (não só cor)', () => {
    expect(estadoDaLinha(item({}))).toEqual({ rotulo: 'Novo', tom: 'brand' })
    expect(estadoDaLinha(item({ status: 'JA_IMPORTADO' }))).toMatchObject({ rotulo: 'Já importado', dica: 'fica de fora' })
  })

  it('parecido diz com qual lançamento e se veio do bot', () => {
    const e = estadoDaLinha(
      item({ status: 'PARECIDO', parecido: { id: 4, descricao: 'mercado', data: '2026-12-09', origem: 'TELEGRAM' } }),
    )
    expect(e).toEqual({ rotulo: 'Parece repetido', tom: 'warning', dica: 'igual a "mercado" de 09/12 (bot)' })
    expect(
      estadoDaLinha(item({ status: 'PARECIDO', parecido: { id: 4, descricao: null, data: '2026-12-09', origem: 'MANUAL' } }))
        .dica,
    ).toBe('igual a "sem descrição" de 09/12')
  })
})
