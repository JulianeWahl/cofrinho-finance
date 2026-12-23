import { createContext, useContext } from 'react'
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

const NaFaixa = createContext(false)

/**
 * Faixa de números: um card só, com os quadros (Stat) separados por divisórias finas.
 * 2×2 no celular e 4 lado a lado no computador (ou 3; com colunas={2}, sempre 2×2).
 * As divisórias são o fundo aparecendo entre as células (gap de 1px), em qualquer arranjo.
 */
export function Faixa({
  children,
  colunas = 4,
  label,
  className = '',
}: {
  children: ReactNode
  colunas?: 2 | 3 | 4 | 5
  label?: string
  /** ex.: h-full, para ficar da altura do bloco ao lado */
  className?: string
}) {
  return (
    <section
      aria-label={label}
      className={`grid grid-cols-2 gap-px overflow-hidden rounded-card border border-border bg-border shadow-raised ${colunas === 2 ? '' : colunas === 3 ? 'lg:grid-cols-3' : colunas === 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-4'} ${className}`}
    >
      <NaFaixa.Provider value>{children}</NaFaixa.Provider>
    </section>
  )
}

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
  info,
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
  /** um ⓘ ao lado do rótulo (InfoDica) */
  info?: ReactNode
}) {
  const naFaixa = useContext(NaFaixa)
  const corpo = (
    <>
      <p className="flex items-center gap-2 text-caption text-text-muted">
        {Icon && naFaixa && <Icon className="size-4 shrink-0" />}
        {Icon && !naFaixa && (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-fill text-brand">
            <Icon className="size-4" />
          </span>
        )}
        {label}
        {info}
      </p>
      <p className={`mt-2 truncate text-title tabular-nums ${naFaixa ? '' : 'sm:text-h1'} ${valueTones[tone]}`}>
        {loading ? <Skeleton className="h-7 w-28" /> : value}
      </p>
      {progress !== undefined && !loading && (
        <span className="mt-2 block">
          <Progress value={progress} label={progressLabel ?? label} tone={progress >= 80 ? 'negative' : 'brand'} />
        </span>
      )}
      {hint && <p className="mt-1 text-caption text-text-subtle">{hint}</p>}
    </>
  )
  const base = naFaixa
    ? `block min-w-0 fundo-card p-4 sm:p-5 ${className}`
    : `block min-w-0 rounded-card border border-border fundo-card p-4 shadow-raised sm:p-5 ${className}`
  return href ? (
    <a href={href} className={`${base} transition-colors duration-fast ${naFaixa ? 'hover:bg-none hover:bg-fill' : 'hover:border-border-strong'}`}>
      {corpo}
    </a>
  ) : (
    <div className={base}>{corpo}</div>
  )
}
