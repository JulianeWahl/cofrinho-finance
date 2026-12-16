import type { ComponentType, ReactNode, SVGProps } from 'react'

import { Skeleton } from './Feedback'

type ProgressTone = 'brand' | 'positive' | 'warning' | 'negative' | 'info'

const fills: Record<ProgressTone, string> = {
  brand: 'bg-brand',
  positive: 'bg-positive',
  warning: 'bg-warning',
  negative: 'bg-negative',
  info: 'bg-info',
}

/** Barra de progresso fina (0–100). O rótulo vai para o leitor de tela. */
export function Progress({ value, tone = 'brand', label }: { value: number; tone?: ProgressTone; label: string }) {
  const pct = Math.max(0, Math.min(100, value))
  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className="block h-2 overflow-hidden rounded-full bg-fill"
    >
      <span
        className={`block h-full rounded-full transition-all duration-slow ${fills[tone]}`}
        style={{ width: `${Math.max(pct, pct > 0 ? 2 : 0)}%` }}
      />
    </span>
  )
}

/** Compatibilidade com o nome antigo. */
export const ProgressBar = Progress

export type StatTone = 'default' | 'positive' | 'negative' | 'warning'

const valueTones: Record<StatTone, string> = {
  default: '',
  positive: 'text-positive',
  negative: 'text-negative',
  warning: 'text-warning',
}

/**
 * Quadro de número: rótulo pequeno, valor grande e uma dica.
 * Com `href` vira link inteiro; com `progress` mostra uma barra (ex.: limite usado).
 */
export function Stat({
  label,
  value,
  hint,
  tone = 'default',
  icon: Icon,
  href,
  progress,
  progressLabel,
  loading = false,
  className = '',
}: {
  label: string
  value: ReactNode
  hint?: ReactNode
  tone?: StatTone
  icon?: ComponentType<SVGProps<SVGSVGElement>>
  href?: string
  progress?: number
  progressLabel?: string
  loading?: boolean
  className?: string
}) {
  const corpo = (
    <>
      <p className="flex items-center gap-2 text-caption text-text-muted">
        {Icon && (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-fill text-brand">
            <Icon className="size-4" />
          </span>
        )}
        {label}
      </p>
      <p className={`mt-2 truncate text-h2 tabular-nums sm:text-h1 ${valueTones[tone]}`}>
        {loading ? <Skeleton className="h-7 w-28" /> : value}
      </p>
      {progress !== undefined && !loading && (
        <span className="mt-2 block">
          <Progress value={progress} label={progressLabel ?? label} tone={progress >= 80 ? 'negative' : 'brand'} />
        </span>
      )}
      {hint && <p className="mt-1 truncate text-caption text-text-subtle">{hint}</p>}
    </>
  )
  const base = `block min-w-0 rounded-card border border-border bg-surface p-4 shadow-raised sm:p-5 ${className}`
  return href ? (
    <a href={href} className={`${base} transition-colors duration-fast hover:border-border-strong`}>
      {corpo}
    </a>
  ) : (
    <div className={base}>{corpo}</div>
  )
}

/** Compatibilidade: StatTile antigo (tone vinha como classe CSS). */
export function StatTile({
  tone = '',
  ...props
}: Omit<Parameters<typeof Stat>[0], 'tone'> & { tone?: string }) {
  const t: StatTone = tone.includes('negative') ? 'negative' : tone.includes('warning') ? 'warning' : tone.includes('positive') ? 'positive' : 'default'
  return <Stat tone={t} {...props} />
}
