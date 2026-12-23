import { describe, expect, it } from 'vitest'

import type { Account, ContaBanco } from '../../api/types'
import { nomeNovo, sugerirDestinos } from './destinos'

function conta(p: Partial<Account>): Account {
  return {
    id: 1,
    nome: 'Conta',
    moeda: 'BRL',
    tipo: 'CORRENTE',
    instituicao: null,
    saldoInicial: 0,
    saldoAtual: 0,
    limite: null,
    limiteDisponivel: null,
    diaFechamento: null,
    diaVencimento: null,
    gatinho: 2,
    ...p,
  }
}
function banco(p: Partial<ContaBanco>): ContaBanco {
  return { id: 10, nome: 'Conta Corrente', numero: null, tipo: 'BANK', moeda: 'BRL', saldo: null, accountId: null, accountNome: null, ...p }
}

describe('para onde vai cada conta do banco', () => {
  it('sugere a conta do cofrinho com o nome do banco, do mesmo tipo e moeda', () => {
    const accounts = [
      conta({ id: 1, nome: 'Carteira', tipo: 'CARTEIRA' }),
      conta({ id: 2, nome: 'Nubank' }),
      conta({ id: 3, nome: 'Nu cartão', instituicao: 'Nubank', tipo: 'CARTAO' }),
    ]
    const contas = [banco({ id: 10 }), banco({ id: 11, nome: 'Ultravioleta', tipo: 'CREDIT' })]
    expect(sugerirDestinos(contas, 'Nubank', accounts, new Set())).toEqual(['conta:2', 'conta:3'])
  })

  it('cria conta nova quando nada combina e nunca sugere a mesma conta duas vezes', () => {
    const accounts = [conta({ id: 2, nome: 'Nubank' })]
    const contas = [banco({ id: 10 }), banco({ id: 11, nome: 'Poupança' })]
    expect(sugerirDestinos(contas, 'Nubank', accounts, new Set())).toEqual(['conta:2', 'nova'])
  })

  it('respeita ligação existente, moeda diferente e contas já usadas por outra conexão', () => {
    const accounts = [conta({ id: 2, nome: 'Nubank' }), conta({ id: 4, nome: 'Wise', moeda: 'EUR' })]
    expect(sugerirDestinos([banco({ accountId: 9 })], 'Nubank', accounts, new Set())).toEqual(['conta:9'])
    expect(sugerirDestinos([banco({ moeda: 'EUR' })], 'Nubank', accounts, new Set())).toEqual(['nova'])
    expect(sugerirDestinos([banco({})], 'Nubank', accounts, new Set([2]))).toEqual(['nova'])
  })

  it('nome da conta nova leva o banco', () => {
    expect(nomeNovo(banco({ nome: 'Conta Corrente' }), 'Inter')).toBe('Inter · Conta Corrente')
    expect(nomeNovo(banco({ nome: 'Nubank Ultravioleta' }), 'Nubank')).toBe('Nubank Ultravioleta')
  })
})
