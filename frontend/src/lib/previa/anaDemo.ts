/**
 * Dados FICTÍCIOS da Ana Demo, só para as prévias de Patrimônio e Potes.
 * Nada aqui vem do backend nem das contas de verdade: as telas mostram o selo
 * "Prévia: dados de exemplo". Quando as telas forem construídas, isto sai.
 */
import type { IconeChave } from '../../components/categoryIcons'
import { addMonths, currentMonth } from '../month'

export type MoedaPrevia = 'BRL' | 'EUR'

/** Cotação de exemplo, fixa, só para somar o euro no total da prévia. */
export const EUR_EM_BRL = 6.2

// ------------------------------------------------------------------ Patrimônio

export interface Investimento {
  tipo: string
  moeda: MoedaPrevia
  valor: number
}

export const INVESTIMENTOS: Investimento[] = [
  { tipo: 'Tesouro Selic', moeda: 'BRL', valor: 52_000 },
  { tipo: 'CDB', moeda: 'BRL', valor: 31_000 },
  { tipo: 'Ações e fundos', moeda: 'BRL', valor: 9_300 },
  { tipo: 'Conta remunerada', moeda: 'EUR', valor: 4_200 },
]

/** Dinheiro parado nas contas (fora dos investimentos). */
export const CONTAS: { nome: string; moeda: MoedaPrevia; valor: number }[] = [
  { nome: 'Conta corrente', moeda: 'BRL', valor: 18_000 },
  { nome: 'Conta em euro', moeda: 'EUR', valor: 1_198.48 },
]

const emBrl = (moeda: MoedaPrevia, v: number) => (moeda === 'EUR' ? v * EUR_EM_BRL : v)
const tudo = [...INVESTIMENTOS.map((i) => ({ moeda: i.moeda, valor: i.valor })), ...CONTAS]

/** Total, parte em reais e parte em euro (na moeda dela e convertida). */
export const PATRIMONIO = (() => {
  const brl = tudo.filter((x) => x.moeda === 'BRL').reduce((s, x) => s + x.valor, 0)
  const eur = tudo.filter((x) => x.moeda === 'EUR').reduce((s, x) => s + x.valor, 0)
  const totalBrl = brl + emBrl('EUR', eur)
  return { totalBrl, brl, eur, eurEmBrl: emBrl('EUR', eur) }
})()

/** Patrimônio no fim de cada mês, em reais, dos últimos 12 meses (o último é o de hoje). */
const EVOLUCAO_BRL = [112_300, 114_800, 116_100, 118_900, 121_400, 123_000, 125_900, 129_300, 132_100, 135_800, 139_600]

export function evolucao(mesAtual = currentMonth()): { mes: string; valor: number }[] {
  const serie = [...EVOLUCAO_BRL, PATRIMONIO.totalBrl]
  return serie.map((valor, i) => ({ mes: addMonths(mesAtual, i - (serie.length - 1)), valor }))
}

/** Investimentos em reais (o euro convertido), do maior para o menor. */
export function investimentosEmBrl(): (Investimento & { emBrl: number })[] {
  return INVESTIMENTOS.map((i) => ({ ...i, emBrl: emBrl(i.moeda, i.valor) })).sort((a, b) => b.emBrl - a.emBrl)
}

export const RESERVA = {
  /** a reserva está no Tesouro Selic */
  valor: 52_000,
  /** média de gastos por mês nos últimos 6 meses */
  gastoMensal: 6_850,
  /** meta: quantos meses de gastos a reserva deveria cobrir */
  metaMeses: 6,
}

/** Rendimento acumulado, com base 100 no começo: a carteira e o CDI, nos últimos 12 meses. */
const CARTEIRA = [100, 100.9, 101.8, 102.6, 103.5, 104.3, 105.4, 106.3, 107.4, 108.6, 109.7, 111.2]
const CDI = [100, 100.9, 101.7, 102.6, 103.4, 104.3, 105.2, 106.1, 107.0, 107.9, 108.8, 109.7]

export function rendimento(mesAtual = currentMonth()): { mes: string; carteira: number; cdi: number }[] {
  return CARTEIRA.map((carteira, i) => ({
    mes: addMonths(mesAtual, i - (CARTEIRA.length - 1)),
    carteira,
    cdi: CDI[i],
  }))
}

export interface Vencimento {
  nome: string
  data: string // AAAA-MM-DD
  moeda: MoedaPrevia
  valor: number
}

export const VENCIMENTOS: Vencimento[] = [
  { nome: 'CDB Banco Exemplo', data: '2027-03-15', moeda: 'BRL', valor: 12_000 },
  { nome: 'LCI Banco Exemplo', data: '2027-06-20', moeda: 'BRL', valor: 8_500 },
  { nome: 'Tesouro Prefixado', data: '2028-01-01', moeda: 'BRL', valor: 10_500 },
]

// ------------------------------------------------------------------ Potes

export type IconePote = IconeChave

export interface Pote {
  id: string
  nome: string
  icone: IconePote
  moeda: MoedaPrevia
  meta: number
  guardado: number
  /** mês do prazo (AAAA-MM) */
  prazo: string
}

export const POTES: Pote[] = [
  { id: 'reserva', nome: 'Reserva de emergência', icone: 'dinheiro', moeda: 'BRL', meta: 30_000, guardado: 18_000, prazo: '2027-12' },
  { id: 'viagem', nome: 'Viagem a Lisboa', icone: 'aviao', moeda: 'EUR', meta: 3_000, guardado: 1_200, prazo: '2027-07' },
  { id: 'notebook', nome: 'Notebook novo', icone: 'notebook', moeda: 'BRL', meta: 6_500, guardado: 4_100, prazo: '2027-04' },
]

/** Meses que faltam até o prazo, contando o mês atual (prazo no mês que vem = 1). */
export function mesesAte(prazo: string, mesAtual = currentMonth()): number {
  const [a, m] = mesAtual.split('-').map(Number)
  const [pa, pm] = prazo.split('-').map(Number)
  return (pa - a) * 12 + (pm - m)
}

export type PlanoPote =
  | { tipo: 'completo' }
  | { tipo: 'atrasado'; falta: number }
  | { tipo: 'guardar'; porMes: number; meses: number; falta: number }

/** Quanto falta e quanto guardar por mês para chegar na meta até o prazo. */
export function planoDoPote(p: Pote, mesAtual = currentMonth()): PlanoPote {
  const falta = Math.max(0, p.meta - p.guardado)
  if (falta === 0) return { tipo: 'completo' }
  const meses = mesesAte(p.prazo, mesAtual)
  if (meses <= 0) return { tipo: 'atrasado', falta }
  return { tipo: 'guardar', porMes: Math.ceil((falta / meses) * 100) / 100, meses, falta }
}
