import type { CardInfo, InstallmentSummary, Summary, SubscriptionSummary } from '../../api/types'
import type { Money as MoneyFx } from '../../lib/fx'
import { href } from '../../lib/router'
import { IconArrowIn, IconArrowOut, IconCard, IconInstallments, IconRepeat, IconWallet } from '../icons'
import { ErrorState, Money, Stat } from '../ui'
import type { QueryLike } from '../ui'

/**
 * Os quatro números do mês: saldo, fluxo, limite disponível e o que já está
 * comprometido (parcelas + assinaturas). Cada um carrega sozinho.
 */
export function OverviewKpis({
  summary,
  cards,
  installments,
  subscriptions,
  cartoes,
  parcelas,
  assinaturas,
  money,
}: {
  summary: QueryLike<Summary>
  cards: QueryLike<unknown>
  installments: QueryLike<unknown>
  subscriptions: QueryLike<unknown>
  cartoes: CardInfo[]
  parcelas: Pick<InstallmentSummary, 'emAndamento' | 'parcelasDoMes'> | undefined
  assinaturas: Pick<SubscriptionSummary, 'ativas' | 'gastoMensal'> | undefined
  money: MoneyFx
}) {
  const cur = money.currency
  const m = (v: number, extra?: { sign?: 'always'; tone?: boolean }) => (
    <Money value={money.value(v)} currency={cur} {...extra} />
  )
  const s = summary.data
  const limite = cartoes.reduce((t, c) => t + c.limite, 0)
  const disponivel = cartoes.reduce((t, c) => t + Math.max(0, c.disponivel), 0)
  const usadoPct = limite > 0 ? (1 - disponivel / limite) * 100 : undefined
  const nParcelas = parcelas?.emAndamento ?? 0
  const nAssinaturas = assinaturas?.ativas ?? 0
  const falhas = [summary, cards, installments, subscriptions].filter((q) => q.error && q.data === undefined)
  const recarregar = () => falhas.forEach((q) => void q.refetch?.())

  return (
    <section aria-label="Números do mês" className="space-y-3">
      {falhas.length > 0 && <ErrorState error={falhas[0].error} onRetry={recarregar} />}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          icon={IconWallet}
          label="Saldo"
          loading={summary.isPending}
          value={s ? m(s.saldo) : <span className="text-text-muted">Sem dados ainda</span>}
          hint={s && <>{m(s.saldoAnterior)} no início do mês</>}
        />
        <Stat
          icon={IconRepeat}
          label="Fluxo do mês"
          loading={summary.isPending}
          value={s ? m(s.resultado, { sign: 'always', tone: true }) : <span className="text-text-muted">Sem dados ainda</span>}
          hint={
            s && (
              <span className="inline-flex items-center gap-2">
                <span className="inline-flex items-center gap-0.5">
                  <IconArrowIn className="size-3.5" />
                  <span className="sr-only">entrou</span>
                  {m(s.totalEntradas)}
                </span>
                <span className="inline-flex items-center gap-0.5">
                  <IconArrowOut className="size-3.5" />
                  <span className="sr-only">saiu</span>
                  {m(s.totalSaidas)}
                </span>
              </span>
            )
          }
        />
        <Stat
          icon={IconCard}
          label="Limite disponível"
          href={href('/panorama/cartoes')}
          loading={cards.isPending}
          value={cartoes.length ? m(disponivel) : <span className="text-text-muted">Sem cartão</span>}
          hint={cartoes.length ? <>de {m(limite)}</> : 'Nenhum cartão neste filtro'}
          progress={usadoPct}
          progressLabel="Limite usado"
        />
        <Stat
          icon={IconInstallments}
          label="Parcelas e assinaturas"
          href={href('/panorama/parcelas')}
          loading={installments.isPending || subscriptions.isPending}
          value={m((parcelas?.parcelasDoMes ?? 0) + (assinaturas?.gastoMensal ?? 0))}
          hint={`${nParcelas} ${nParcelas === 1 ? 'parcelamento' : 'parcelamentos'} · ${nAssinaturas} ${nAssinaturas === 1 ? 'assinatura' : 'assinaturas'}`}
        />
      </div>
    </section>
  )
}
