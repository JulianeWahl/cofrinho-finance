import type { ButtonHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react'

import { PiggyMark } from './Logo'

// ------------------------------------------------------------------ superfícies

export function Card({
  title,
  subtitle,
  action,
  children,
  className = '',
}: {
  title?: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`rounded-card border border-line bg-surface p-5 shadow-card sm:p-6 ${className}`}>
      {(title || action) && (
        <header className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            {title && <h2 className="text-[15px] font-bold tracking-tight">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  )
}

/** Título de página com subtítulo e ações à direita. */
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

// ---------------------------------------------------------------------- estados

export function Spinner({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-10 text-sm text-muted">
      <span className="size-4 animate-spin rounded-full border-2 border-line border-t-brand" />
      {label}
    </div>
  )
}

export function Skeleton({ className = 'h-4 w-24' }: { className?: string }) {
  return <span className={`inline-block animate-pulse rounded-md bg-surface-2 ${className}`} />
}

export function ErrorMessage({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : 'Erro inesperado.'
  return (
    <p role="alert" className="rounded-xl bg-negative-soft px-3 py-2 text-sm text-negative">
      ⚠ {message}
    </p>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-10 text-center text-sm text-muted">{children}</p>
}

/** Estado vazio com o porquinho: para telas inteiras sem dados. */
export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-14 text-center">
      <PiggyMark className="size-14 opacity-90" />
      <h2 className="text-lg font-bold">{title}</h2>
      {children && <div className="max-w-md text-sm text-muted">{children}</div>}
      {action}
    </div>
  )
}

// ------------------------------------------------------------------- controles

type Variant = 'primary' | 'secondary' | 'ghost'

const variants: Record<Variant, string> = {
  primary: 'bg-brand text-on-brand hover:bg-brand-strong',
  secondary: 'border border-line bg-surface text-ink hover:bg-surface-2',
  ghost: 'text-muted hover:bg-surface-2 hover:text-ink',
}

export function buttonStyles(variant: Variant = 'secondary', extra = '') {
  return `inline-flex h-9 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${extra}`
}

export function Button({
  variant = 'secondary',
  className = '',
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type={type} className={buttonStyles(variant, className)} {...props} />
}

/** Compatibilidade com componentes antigos. */
export const buttonClass = buttonStyles('secondary')

export const inputClass =
  'h-9 rounded-xl border border-line bg-surface px-3 text-sm text-ink placeholder:text-faint focus:border-brand focus:ring-2 focus:ring-brand/25 focus:outline-none'

export function Select({
  label,
  children,
  className = '',
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return (
    <label className={`flex flex-col gap-1 text-xs font-semibold text-muted ${className}`}>
      {label}
      <select {...props} className={inputClass}>
        {children}
      </select>
    </label>
  )
}

/** Botões lado a lado em que só um fica ativo (ex.: Despesas | Receitas). */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: ReactNode; title?: string }[]
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-full bg-surface-2 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          title={o.title}
          onClick={() => onChange(o.value)}
          className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
            o.value === value ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

// ----------------------------------------------------------------------- selos

type Tone = 'neutral' | 'brand' | 'positive' | 'negative' | 'warning' | 'info'

const tones: Record<Tone, string> = {
  neutral: 'bg-surface-2 text-muted',
  brand: 'bg-brand-soft text-brand-strong',
  positive: 'bg-positive-soft text-positive',
  negative: 'bg-negative-soft text-negative',
  warning: 'bg-warning-soft text-warning',
  info: 'bg-info-soft text-info',
}

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${tones[tone]}`}>
      {children}
    </span>
  )
}

// ------------------------------------------------------------------- números

/** Quadro de número: rótulo, valor grande e uma dica. */
export function StatTile({
  label,
  value,
  hint,
  tone = '',
  loading = false,
}: {
  label: string
  value: ReactNode
  hint?: ReactNode
  tone?: string
  loading?: boolean
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
      <p className="text-xs font-semibold text-muted">{label}</p>
      <p className={`mt-1.5 truncate text-lg font-extrabold tracking-tight tabular-nums sm:text-2xl ${tone}`}>
        {loading ? <Skeleton className="h-7 w-28" /> : value}
      </p>
      {hint && <p className="mt-0.5 truncate text-[11px] text-muted">{hint}</p>}
    </div>
  )
}

/** Barra de progresso fina; `tone` escolhe a cor do preenchimento. */
export function ProgressBar({
  value,
  tone = 'brand',
  label,
}: {
  value: number
  tone?: 'brand' | 'positive' | 'warning' | 'negative'
  label: string
}) {
  const pct = Math.max(0, Math.min(100, value))
  const fill = { brand: 'bg-brand', positive: 'bg-positive', warning: 'bg-warning', negative: 'bg-negative' }[tone]
  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className="block h-2 overflow-hidden rounded-full bg-surface-2"
    >
      <span className={`block h-full rounded-full ${fill}`} style={{ width: `${Math.max(pct, pct > 0 ? 2 : 0)}%` }} />
    </span>
  )
}
