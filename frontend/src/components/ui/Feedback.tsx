import type { ReactNode } from 'react'

import { IconAlert } from '../icons'
import { Mascote } from '../Mascote'
import { Ilustracao, type Cena } from '../Ilustracao'
import { Button } from './Button'

/** Giro pequeno (dentro de botões e textos). Decorativo: o estado vai no aria-busy/role. */
export function Spin({ className = 'size-4' }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent opacity-70 ${className}`}
    />
  )
}

/** Carregando um bloco inteiro (quando não há forma de skeleton que faça sentido). */
export function Spinner({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-10 text-body text-text-muted">
      <Spin className="size-4 text-brand" />
      {label}
    </div>
  )
}

/** Retângulo pulsando no formato do conteúdo que vai chegar. */
export function Skeleton({ className = 'h-4 w-24' }: { className?: string }) {
  return <span aria-hidden className={`inline-block animate-pulse rounded-badge bg-fill ${className}`} />
}

function mensagem(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Algo deu errado. Tente de novo em instantes.'
}

/** Erro com explicação e, quando dá, botão de tentar de novo. */
export function ErrorState({
  error,
  onRetry,
  retrying = false,
  className = '',
}: {
  error: unknown
  onRetry?: () => void
  retrying?: boolean
  className?: string
}) {
  return (
    <div
      role="alert"
      className={`flex flex-wrap items-start gap-3 rounded-control bg-negative-soft px-4 py-3 text-body text-negative ${className}`}
    >
      <IconAlert className="mt-0.5 size-4 shrink-0" />
      <p className="min-w-0 flex-1">{mensagem(error)}</p>
      {onRetry && (
        <Button size="sm" variant="secondary" onClick={onRetry} loading={retrying}>
          Tentar de novo
        </Button>
      )}
    </div>
  )
}

/** Vazio dentro de um card (uma linha de texto). */
export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-10 text-center text-body text-text-muted">{children}</p>
}

/** Vazio de tela inteira: gatinho (com o objeto da cena, se houver), título, explicação e a ação que resolve. */
export function EmptyState({
  title,
  children,
  action,
  cena,
}: {
  title: string
  children?: ReactNode
  action?: ReactNode
  cena?: Cena
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-14 text-center">
      {cena ? <Ilustracao cena={cena} className="h-20 w-26" /> : <Mascote tamanho={96} className="size-24" />}
      <h2 className="text-title">{title}</h2>
      {children && <div className="max-w-md text-body text-text-muted">{children}</div>}
      {action}
    </div>
  )
}

/** O que o QueryState precisa de uma consulta do TanStack Query. */
export interface QueryLike<T> {
  data: T | undefined
  isPending: boolean
  error: unknown
  isRefetching?: boolean
  refetch?: () => unknown
}

/**
 * Os três estados de qualquer consulta, sempre do mesmo jeito:
 * carregando (skeleton com a forma do conteúdo), erro com "tentar de novo" e vazio com ação.
 */
export function QueryState<T>({
  query,
  loading = <Spinner />,
  isEmpty,
  empty,
  children,
}: {
  query: QueryLike<T>
  loading?: ReactNode
  isEmpty?: (data: T) => boolean
  empty?: ReactNode
  children: (data: T) => ReactNode
}) {
  if (query.error && query.data === undefined) {
    return (
      <ErrorState
        error={query.error}
        onRetry={query.refetch ? () => void query.refetch?.() : undefined}
        retrying={query.isRefetching}
      />
    )
  }
  if (query.isPending || query.data === undefined) return <>{loading}</>
  if (isEmpty?.(query.data)) return <>{empty ?? <Empty>Nada por aqui ainda.</Empty>}</>
  return <>{children(query.data)}</>
}
