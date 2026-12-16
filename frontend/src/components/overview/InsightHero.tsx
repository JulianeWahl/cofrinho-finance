import type { Insight, Insights, Tom } from '../../api/types'
import { IconSparkle } from '../icons'
import { ErrorMessage, Skeleton } from '../ui'
import { maskMoneyInText } from '../../lib/money'

const TOM: Record<Tom, { card: string; chip: string; label: string }> = {
  ALERTA: { card: 'bg-warning-soft', chip: 'bg-surface text-warning', label: 'Atenção' },
  POSITIVO: { card: 'bg-positive-soft', chip: 'bg-surface text-positive', label: 'Boa notícia' },
  DICA: { card: 'bg-info-soft', chip: 'bg-surface text-info', label: 'Dica' },
  NEUTRO: { card: 'bg-brand-soft', chip: 'bg-surface text-brand-strong', label: 'Curiosidade' },
}

/** O insight mais importante em destaque, e os demais logo abaixo. */
export function InsightHero({ data, isLoading, error }: { data?: Insights; isLoading: boolean; error: unknown }) {
  if (error) return <ErrorMessage error={error} />
  if (isLoading || !data) {
    return (
      <div className="rounded-card border border-line bg-surface p-6 shadow-card">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="mt-3 h-4 w-3/4" />
      </div>
    )
  }

  const destaque = data.destaque
  const outros = data.insights.filter((i) => i.codigo !== destaque.codigo || i.titulo !== destaque.titulo)
  const t = TOM[destaque.tom]

  return (
    <section aria-label="Insights do cofrinho" className="space-y-3">
      <div className={`rounded-card p-5 sm:p-6 ${t.card}`}>
        <div className="flex items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-surface text-2xl shadow-card" aria-hidden>
            {destaque.emoji}
          </span>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide uppercase text-muted">
              <IconSparkle className="size-3.5" /> O cofrinho notou
              <span className={`ml-1 rounded-full px-2 py-0.5 normal-case tracking-normal ${t.chip}`}>{t.label}</span>
            </p>
            <h2 className="mt-1 text-lg font-extrabold tracking-tight sm:text-xl">{maskMoneyInText(destaque.titulo)}</h2>
            <p className="mt-1 text-sm text-ink/80">{maskMoneyInText(destaque.mensagem)}</p>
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
  return (
    <li className="flex gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl text-lg ${t.card}`} aria-hidden>
        {insight.emoji}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-bold leading-snug">{maskMoneyInText(insight.titulo)}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">{maskMoneyInText(insight.mensagem)}</p>
      </div>
    </li>
  )
}
