import type { Moeda } from '../api/types'

/**
 * Sugestão de moeda para uma conta nova, pelo nome ou pelo banco. Só sugere: a moeda
 * aparece no formulário para a pessoa confirmar.
 * - banco brasileiro → BRL;
 * - conta que guarda várias moedas (Wise, Nomad, Revolut…) → pergunta qual.
 */
export type SugestaoMoeda = { tipo: 'moeda'; moeda: Moeda; banco: string } | { tipo: 'perguntar'; banco: string } | null

const VARIAS_MOEDAS: [string, string][] = [
  ['wise', 'Wise'],
  ['nomad', 'Nomad'],
  ['revolut', 'Revolut'],
  ['avenue', 'Avenue'],
  ['payoneer', 'Payoneer'],
  ['n26', 'N26'],
  ['c6 global', 'C6 Global'],
  ['inter global', 'Inter Global'],
]

const BRASILEIROS: [string, string][] = [
  ['nubank', 'Nubank'],
  ['nu pagamentos', 'Nubank'],
  ['itau', 'Itaú'],
  ['bradesco', 'Bradesco'],
  ['santander', 'Santander'],
  ['caixa', 'Caixa'],
  ['banco do brasil', 'Banco do Brasil'],
  ['inter', 'Inter'],
  ['c6', 'C6'],
  ['picpay', 'PicPay'],
  ['mercado pago', 'Mercado Pago'],
  ['btg', 'BTG'],
  ['xp', 'XP'],
  ['sicoob', 'Sicoob'],
  ['sicredi', 'Sicredi'],
  ['neon', 'Neon'],
  ['pagbank', 'PagBank'],
  ['pagseguro', 'PagBank'],
  ['banrisul', 'Banrisul'],
  ['original', 'Original'],
  ['will bank', 'Will Bank'],
]

function normaliza(s: string): string {
  return ` ${s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')} `
}

export function sugerirMoeda(nome: string, instituicao: string): SugestaoMoeda {
  const texto = normaliza(`${nome} ${instituicao}`)
  const tem = (chave: string) => texto.includes(` ${chave} `)
  // "Inter Global" e "C6 Global" antes de "Inter" e "C6"
  const varias = VARIAS_MOEDAS.find(([k]) => tem(k))
  if (varias) return { tipo: 'perguntar', banco: varias[1] }
  const br = BRASILEIROS.find(([k]) => tem(k))
  if (br) return { tipo: 'moeda', moeda: 'BRL', banco: br[1] }
  return null
}
