import type { TipoConta } from '../../api/types'

/** Nome de cada tipo de conta, como aparece na tela. */
export const TIPO_NOME: Record<TipoConta, string> = {
  CORRENTE: 'Conta corrente',
  POUPANCA: 'Poupança',
  CARTEIRA: 'Carteira',
  CARTAO: 'Cartão de crédito',
}
