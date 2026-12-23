import { describe, expect, it } from 'vitest'
import type { Account, Transaction } from '../api/types'
import { idsDePagamentoDeFatura } from '../lib/pagamentoDeFatura'

const conta = (id: number, tipo: Account['tipo']) => ({ id, tipo }) as Account
const lanc = (id: number, accountId: number, transferId: string | null, descricao: string | null = null) =>
  ({ id, accountId, transferId, descricao }) as Transaction

describe('idsDePagamentoDeFatura', () => {
  const contas = [conta(1, 'CORRENTE'), conta(2, 'CARTAO'), conta(3, 'POUPANCA')]

  it('as duas pernas da transferência que vai para um cartão', () => {
    const ts = [lanc(10, 1, 'a'), lanc(11, 2, 'a'), lanc(12, 1, 'b'), lanc(13, 3, 'b'), lanc(14, 1, null)]
    expect([...idsDePagamentoDeFatura(ts, contas)].sort()).toEqual([10, 11])
  })

  it('só a perna da conta corrente na lista: reconhece pela descrição do app', () => {
    expect([...idsDePagamentoDeFatura([lanc(20, 1, 'c', 'Pagamento da fatura')], contas)]).toEqual([20])
    expect(idsDePagamentoDeFatura([lanc(21, 1, 'd', 'Guardar na poupança')], contas).size).toBe(0)
  })

  it('lançamento comum com a mesma descrição não é transferência', () => {
    expect(idsDePagamentoDeFatura([lanc(30, 1, null, 'Pagamento da fatura')], contas).size).toBe(0)
  })
})
