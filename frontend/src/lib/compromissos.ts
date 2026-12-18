import type { Installment, InstallmentSummary, Subscription, SubscriptionSummary } from '../api/types'

/**
 * Resumo de parcelas e assinaturas de UMA conta (o topo com uma conta escolhida).
 * O servidor resume por moeda; aqui a conta conta só o que é dela, para a Visão geral
 * bater com as páginas de Parcelas e Assinaturas.
 *
 * Parcela do mês: parcelamento ativo cuja última parcela ainda não passou deste mês.
 */
export function resumoDaConta(
  parcelamentos: Installment[],
  assinaturas: Subscription[],
  accountId: number,
  mesAtual: string,
): { parcelas: Pick<InstallmentSummary, 'emAndamento' | 'parcelasDoMes'>; assinaturas: Pick<SubscriptionSummary, 'ativas' | 'gastoMensal'> } {
  const ativos = parcelamentos.filter((p) => p.accountId === accountId && p.status === 'ATIVO')
  const ativas = assinaturas.filter((s) => s.accountId === accountId && s.ativo)
  return {
    parcelas: {
      emAndamento: ativos.length,
      parcelasDoMes: ativos.filter((p) => p.ultimaParcela.slice(0, 7) >= mesAtual).reduce((t, p) => t + p.valorParcela, 0),
    },
    assinaturas: { ativas: ativas.length, gastoMensal: ativas.reduce((t, s) => t + s.valorMensal, 0) },
  }
}
