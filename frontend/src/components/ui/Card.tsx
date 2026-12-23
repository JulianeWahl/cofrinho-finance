import type { ReactNode } from 'react'

const paddings = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
} as const

/** Bloco de conteúdo sobre o fundo. Título vira <h2>; ação fica à direita. */
export function Card({
  title,
  subtitle,
  action,
  children,
  padding = 'md',
  className = '',
}: {
  title?: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  children: ReactNode
  padding?: keyof typeof paddings
  className?: string
}) {
  return (
    <section className={`rounded-card border border-border bg-surface shadow-raised ${paddings[padding]} ${className}`}>
      {(title || action) && (
        <header className={`mb-4 flex flex-wrap items-start justify-between gap-2 ${padding === 'none' ? 'px-5 pt-5 sm:px-6 sm:pt-6' : ''}`}>
          <div className="min-w-0">
            {title && <h2 className="text-title">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-caption text-text-muted">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  )
}

/** Cabeçalho da página: título (h1) e subtítulo à esquerda, a ação à direita, alinhada ao topo (no celular desce). Use as="h2" dentro de uma página que já tem h1. */
export function PageHeader({
  title,
  subtitle,
  actions,
  as: Heading = 'h1',
}: {
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  as?: 'h1' | 'h2'
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <Heading className={Heading === 'h1' ? 'text-h1 lg:text-display' : 'text-h2'}>{title}</Heading>
        {subtitle && <p className="mt-1 text-body text-text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
