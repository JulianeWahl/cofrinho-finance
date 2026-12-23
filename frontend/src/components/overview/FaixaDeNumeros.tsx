import type { CardInfo, InstallmentSummary, Summary, SubscriptionSummary } from '../../api/types'
import type { Money as MoneyFx } from '../../lib/fx'
import { href } from '../../lib/router'
import { IconArrowIn, IconArrowOut, IconCard, IconInstallments, IconRepeat, IconWallet } from '../icons'
import { CONVITE_CARTAO } from '../fancy/FlipCard'
import { ErrorState, Money, Progress, Skeleton } from '../ui'
import type { QueryLike } from '../ui'
import type { ComponentType, ReactNode, SVGProps } from 'react'

/**
 * Os quatro números do mês: saldo, fluxo, limite disponível e o que já está
 * comprometido (parcelas + assinaturas). Numa faixa só, com divisórias finas
 * (2×2 no celular). Cada um carrega sozinho.
 */
export function FaixaDeNumeros({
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
      <div className="grid grid-cols-2 overflow-hidden rounded-card border border-border fundo-card shadow-raised lg:grid-cols-4">
        <Celula
          posicao={0}
          icon={IconWallet}
          label="Saldo"
          loading={summary.isPending}
          value={s ? m(s.saldo) : <span className="text-text-muted">Sem dados ainda</span>}
          hint={s && <>{m(s.saldoAnterior)} no início do mês</>}
        />
        <Celula
          posicao={1}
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
        <Celula
          posicao={2}
          icon={IconCard}
          label="Limite disponível"
          href={href('/panorama/cartoes')}
          loading={cards.isPending}
          value={cartoes.length ? m(disponivel) : <span className="text-text-muted">{m(0)}</span>}
          hint={cartoes.length ? <>de {m(limite)}</> : CONVITE_CARTAO}
          progress={usadoPct}
          progressLabel="Limite usado"
        />
        <Celula
          posicao={3}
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

/** Divisórias da faixa: 2×2 no celular (vertical e horizontal), 4 lado a lado no computador. */
const DIVISORIAS = [
  'border-b border-r border-border lg:border-b-0',
  'border-b border-border lg:border-b-0 lg:border-r',
  'border-r border-border',
  '',
]

function Celula({
  posicao,
  icon: Icone,
  label,
  value,
  hint,
  href: link,
  progress,
  progressLabel,
  loading,
}: {
  posicao: number
  icon: ComponentType<SVGProps<SVGSVGElement>>
  label: string
  value: ReactNode
  hint?: ReactNode
  href?: string
  progress?: number
  progressLabel?: string
  loading: boolean
}) {
  const corpo = (
    <>
      <p className="flex items-center gap-1.5 text-caption text-text-muted">
        <Icone className="size-4 shrink-0" />
        {label}
      </p>
      <p className="mt-1.5 truncate text-title tabular-nums">{loading ? <Skeleton className="h-6 w-24" /> : value}</p>
      {progress !== undefined && !loading && (
        <span className="mt-2 block">
          <Progress value={progress} label={progressLabel ?? label} tone={progress >= 80 ? 'negative' : 'brand'} />
        </span>
      )}
      {hint && <p className="mt-1 text-caption text-text-subtle">{hint}</p>}
    </>
  )
  const base = `block min-w-0 p-4 sm:p-5 ${DIVISORIAS[posicao]}`
  return link ? (
    <a href={link} className={`${base} transition-colors duration-fast hover:bg-fill`}>
      {corpo}
    </a>
  ) : (
    <div className={base}>{corpo}</div>
  )
}
