import { describe, expect, it } from 'vitest'

import type { Installment, Subscription } from '../api/types'
import { listaDeNomes, resultadoDaBusca } from './assinaturas'
import { resumoDaConta } from './compromissos'
import { patrimonio, totalsByCurrency } from './patrimonio'

const rates = { date: '2026-12-16', fonte: 'PTAX' as const, rates: { BRL: 1, EUR: 6, USD: 5 } }

describe('patrimônio', () => {
  const contas = [
    { moeda: 'BRL' as const, tipo: 'CORRENTE', saldoAtual: 1000 },
    { moeda: 'BRL' as const, tipo: 'CARTAO', saldoAtual: -500 },
    { moeda: 'EUR' as const, tipo: 'CORRENTE', saldoAtual: 100 },
  ]

  it('soma sem cartões, BRL primeiro', () => {
    expect(totalsByCurrency(contas)).toEqual([
      ['BRL', 1000],
      ['EUR', 100],
    ])
  })

  it('total na moeda escolhida e "inclui" as outras na moeda original', () => {
    const p = patrimonio(totalsByCurrency(contas), 'BRL', rates)
    expect(p.total).toBeCloseTo(1600)
    expect(p.inclui).toEqual([['EUR', 100]])
    expect(p.semCotacao).toEqual([])
    expect(patrimonio(totalsByCurrency(contas), 'EUR', rates).inclui).toEqual([['BRL', 1000]])
  })

  it('sem cotação: o que não converte fica fora da soma, à parte', () => {
    const p = patrimonio(totalsByCurrency(contas), 'BRL', null)
    expect(p.total).toBe(1000)
    expect(p.semCotacao).toEqual([['EUR', 100]])
  })
})

describe('resumo de uma conta só', () => {
  const parc = (accountId: number, status: Installment['status'], ultima: string, valorParcela: number) =>
    ({ accountId, status, ultimaParcela: ultima, valorParcela }) as Installment
  const sub = (accountId: number, ativo: boolean, valorMensal: number) => ({ accountId, ativo, valorMensal }) as Subscription

  it('conta só o que é da conta, ativo e ainda com parcela neste mês', () => {
    const r = resumoDaConta(
      [parc(1, 'ATIVO', '2027-03-20', 150), parc(1, 'FINALIZADO', '2026-10-01', 99), parc(2, 'ATIVO', '2027-01-01', 50)],
      [sub(1, true, 1800), sub(1, false, 10), sub(2, true, 21.9)],
      1,
      '2026-12',
    )
    expect(r.parcelas).toEqual({ emAndamento: 1, parcelasDoMes: 150 })
    expect(r.assinaturas).toEqual({ ativas: 1, gastoMensal: 1800 })
  })
})

describe('procurar assinaturas', () => {
  it('lista de nomes em português', () => {
    expect(listaDeNomes(['Netflix'])).toBe('Netflix')
    expect(listaDeNomes(['Netflix', 'Spotify'])).toBe('Netflix e Spotify')
    expect(listaDeNomes(['A', 'B', 'C'])).toBe('A, B e C')
  })

  it('resultado vira um aviso curto, sem travessão', () => {
    const nada = resultadoDaBusca({ criadas: [], vinculadas: 3, retiradas: [] })
    expect(nada).toMatchObject({ tone: 'info', title: 'Nenhuma assinatura nova' })
    const achou = resultadoDaBusca({ criadas: [{ descricao: 'Netflix' }, { descricao: 'Spotify' }] as Subscription[], vinculadas: 0, retiradas: [] })
    expect(achou.title).toBe('Achei 2 assinaturas novas')
    expect(achou.description).toContain('Netflix e Spotify.')
    // conta fixa que uma busca antiga tinha detectado
    const aluguel = resultadoDaBusca({ criadas: [], vinculadas: 0, retiradas: ['Aluguel'] })
    expect(aluguel).toMatchObject({ tone: 'success', title: 'Aluguel saiu da lista' })
    expect(aluguel.description).toContain('É conta fixa, não assinatura')
    expect(aluguel.description).toContain('Não são assinaturas')
    const ambos = resultadoDaBusca({ criadas: [{ descricao: 'Netflix' }] as Subscription[], vinculadas: 0, retiradas: ['Aluguel', 'Condomínio'] })
    expect(ambos.title).toBe('Achei 1 assinatura nova')
    expect(ambos.description).toContain('Aluguel e Condomínio saíram da lista porque são contas fixas')
    expect(JSON.stringify([nada, achou, aluguel, ambos])).not.toContain('—')
  })
})
