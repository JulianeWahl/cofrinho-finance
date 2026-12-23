import type { Account, Transaction } from '../api/types'

/**
 * Ids dos lançamentos que são pagamento de fatura: transferência que vai para um cartão.
 * Só com o que o front-end já tem: a perna que está num cartão, a outra perna da mesma
 * transferência (mesmo transferId) quando ela está na lista, ou a descrição que o app
 * usa ao pagar a fatura ("Pagamento da fatura").
 */
export function idsDePagamentoDeFatura(ts: readonly Transaction[], contas: readonly Account[]): Set<number> {
  const cartoes = new Set(contas.filter((c) => c.tipo === 'CARTAO').map((c) => c.id))
  const transferenciasDeCartao = new Set<string>()
  for (const t of ts) {
    if (t.transferId && (cartoes.has(t.accountId) || /^pagamento d[ae] fatura/i.test(t.descricao?.trim() ?? ''))) {
      transferenciasDeCartao.add(t.transferId)
    }
  }
  return new Set(ts.filter((t) => t.transferId && transferenciasDeCartao.has(t.transferId)).map((t) => t.id))
}
