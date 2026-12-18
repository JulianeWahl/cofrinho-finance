import type { ComponentType, SVGProps } from 'react'

import type { Insight, Insights, Tom } from '../../api/types'
import { maskMoneyInText } from '../../lib/money'
import { IconAlert, IconBulb, IconCheck, IconSparkle } from '../icons'
import { QueryState, Skeleton } from '../ui'
import type { QueryLike } from '../ui'

/** Tom → ícone do nosso conjunto, cor e nome (o nome vai escrito: a cor nunca fica sozinha). */
const TOM: Record<Tom, { icon: ComponentType<SVGProps<SVGSVGElement>>; card: string; ink: string; label: string }> = {
  ALERTA: { icon: IconAlert, card: 'bg-warning-soft', ink: 'text-warning', label: 'Atenção' },
  POSITIVO: { icon: IconCheck, card: 'bg-positive-soft', ink: 'text-positive', label: 'Boa notícia' },
  DICA: { icon: IconBulb, card: 'bg-info-soft', ink: 'text-info', label: 'Dica' },
  NEUTRO: { icon: IconSparkle, card: 'bg-brand-soft', ink: 'text-brand-text', label: 'Curiosidade' },
}

/** O insight mais importante em destaque, e os demais logo abaixo. */
export function InsightHero({ query }: { query: QueryLike<Insights> }) {
  return (
    <QueryState
      query={query}
      loading={
        <div className="rounded-card border border-border bg-surface p-6 shadow-raised" aria-hidden>
          <div>
            <Skeleton className="h-5 w-40" />
          </div>
          <div className="mt-3">
            <Skeleton className="h-4 w-3/4" />
          </div>
        </div>
      }
    >
      {(data) => <Conteudo data={data} />}
    </QueryState>
  )
}

function Conteudo({ data }: { data: Insights }) {
  const destaque = data.destaque
  const outros = data.insights.filter((i) => i.codigo !== destaque.codigo || i.titulo !== destaque.titulo)
  const t = TOM[destaque.tom]
  const Icone = t.icon

  return (
    <section aria-label="O cofrinho notou" className="space-y-3">
      <div className={`rounded-card p-5 sm:p-6 ${t.card}`}>
        <div className="flex items-start gap-4">
          <span
            className={`flex size-12 shrink-0 items-center justify-center rounded-control bg-surface shadow-raised ${t.ink}`}
            aria-hidden
          >
            <Icone className="size-6" />
          </span>
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-1.5 text-caption text-text-muted">
              <IconSparkle className="size-3.5" /> O cofrinho notou
              <span className={`rounded-full bg-surface px-2 py-0.5 font-semibold ${t.ink}`}>{t.label}</span>
            </p>
            <h2 className="mt-1 text-title sm:text-h2">{maskMoneyInText(destaque.titulo)}</h2>
            <p className="mt-1 text-body text-text-muted">{maskMoneyInText(destaque.mensagem)}</p>
          </div>
        </div>
      </div>

      {outros.length > 0 && (
        <ul className={`grid gap-3 ${gradeDosAvisos(Math.min(outros.length, 6))}`}>
          {outros.slice(0, 6).map((i) => (
            <InsightItem key={`${i.codigo}-${i.titulo}`} insight={i} />
          ))}
        </ul>
      )}
    </section>
  )
}

/**
 * Colunas conforme a quantidade, para não sobrar card sozinho na última linha:
 * 2 → 2 colunas; 3 → 3 colunas; 4 → 2×2 e 4 lado a lado em telas largas; 6 → 2×3 ou 3×2.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function gradeDosAvisos(n: number): string {
  if (n <= 1) return ''
  if (n === 2) return 'sm:grid-cols-2'
  if (n === 3) return 'md:grid-cols-3'
  if (n === 4) return 'sm:grid-cols-2 xl:grid-cols-4'
  return 'sm:grid-cols-2 lg:grid-cols-3'
}

function InsightItem({ insight }: { insight: Insight }) {
  const t = TOM[insight.tom]
  const Icone = t.icon
  return (
    <li className="flex gap-3 rounded-card border border-border bg-surface p-4 shadow-raised">
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-control ${t.card} ${t.ink}`}>
        <Icone className="size-4" aria-hidden />
        <span className="sr-only">{t.label}:</span>
      </span>
      <div className="min-w-0">
        <p className="text-body font-semibold">{maskMoneyInText(insight.titulo)}</p>
        <p className="mt-0.5 text-caption font-normal text-text-muted">{maskMoneyInText(insight.mensagem)}</p>
      </div>
    </li>
  )
}
