import type { ComponentType, ReactNode, SVGProps } from 'react'

import type { Insight, Insights, Tom } from '../../api/types'
import { maskMoneyInText } from '../../lib/money'
import { href } from '../../lib/router'
import type { Route } from '../../lib/router'
import { IconAlert, IconBulb, IconCheck, IconChevronRight, IconSparkle } from '../icons'
import { QueryState, Skeleton } from '../ui'
import type { QueryLike } from '../ui'

/**
 * Tom → ícone, quadradinho e nome. Verde para o que é bom, vermelho para alerta,
 * neutro para dica e curiosidade. O nome vai escrito: a cor nunca fica sozinha.
 */
const TOM: Record<Tom, { icon: ComponentType<SVGProps<SVGSVGElement>>; tile: string; label: string }> = {
  ALERTA: { icon: IconAlert, tile: 'bg-negative-soft text-negative', label: 'Atenção' },
  POSITIVO: { icon: IconCheck, tile: 'bg-positive-soft text-positive', label: 'Boa notícia' },
  DICA: { icon: IconBulb, tile: 'bg-fill text-text-muted', label: 'Dica' },
  NEUTRO: { icon: IconSparkle, tile: 'bg-fill text-text-muted', label: 'Curiosidade' },
}

/** Para onde a seta de cada aviso leva (a tela do assunto); sem destino, sem seta. */
// eslint-disable-next-line react-refresh/only-export-components
export function rotaDoAviso(codigo: string): Route | undefined {
  if (codigo === 'ASSINATURAS' || codigo === 'ASSINATURA_HOJE') return '/panorama/assinaturas'
  if (codigo === 'FATURA_VENCENDO' || codigo === 'LIMITE_ALTO') return '/panorama/cartoes'
  if (codigo === 'PARCELAS_TERMINANDO') return '/panorama/parcelas'
  if (codigo.startsWith('CATEGORIA_')) return '/panorama/categorias'
  if (codigo === 'TUDO_TRANQUILO') return undefined
  return '/panorama/extrato'
}

/** "O cofrinho notou": o aviso mais importante em destaque e os demais em linhas com seta. */
export function ListaDeAvisos({ query }: { query: QueryLike<Insights> }) {
  return (
    <QueryState
      query={query}
      loading={
        <div className="rounded-card border border-border bg-surface-raised p-5" aria-hidden>
          <Skeleton className="h-4 w-32" />
          <div className="mt-3">
            <Skeleton className="h-5 w-3/4" />
          </div>
        </div>
      }
    >
      {(data) => <Conteudo data={data} />}
    </QueryState>
  )
}

/** A linha inteira é o alvo: link quando o assunto tem tela, texto quando não tem. */
function Alvo({ rota, className, children }: { rota: Route | undefined; className: string; children: ReactNode }) {
  return rota ? (
    <a href={href(rota)} className={`${className} transition-colors duration-fast hover:bg-fill`}>
      {children}
      <IconChevronRight className="size-4 shrink-0 self-center text-text-subtle" />
    </a>
  ) : (
    <div className={className}>{children}</div>
  )
}

function Conteudo({ data }: { data: Insights }) {
  const destaque = data.destaque
  const outros = data.insights.filter((i) => i.codigo !== destaque.codigo || i.titulo !== destaque.titulo).slice(0, 4)
  const t = TOM[destaque.tom]
  const Icone = t.icon

  return (
    <section aria-label="O cofrinho notou" className="space-y-3">
      <Alvo rota={rotaDoAviso(destaque.codigo)} className="flex gap-4 rounded-card border border-border bg-surface-raised p-5">
        <span className={`flex size-11 shrink-0 items-center justify-center rounded-control ${t.tile}`}>
          <Icone className="size-5" aria-hidden />
          <span className="sr-only">{t.label}:</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-caption text-text-muted">O cofrinho notou</span>
          <span className="mt-0.5 block text-body font-semibold">{maskMoneyInText(destaque.titulo)}</span>
          <span className="mt-0.5 block text-caption text-text-muted">{maskMoneyInText(destaque.mensagem)}</span>
        </span>
      </Alvo>

      {outros.length > 0 && (
        // celular: blocos pequenos lado a lado; computador: linhas com divisória
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-1 lg:gap-0 lg:divide-y lg:divide-border">
          {outros.map((i, n) => (
            <Linha key={`${i.codigo}-${i.titulo}`} insight={i} sozinha={n === outros.length - 1 && outros.length % 2 === 1} />
          ))}
        </ul>
      )}
    </section>
  )
}

function Linha({ insight, sozinha }: { insight: Insight; sozinha: boolean }) {
  const t = TOM[insight.tom]
  const Icone = t.icon
  return (
    <li className={sozinha ? 'col-span-2 lg:col-span-1' : ''}>
      <Alvo
        rota={rotaDoAviso(insight.codigo)}
        className="flex h-full gap-3 rounded-card border border-border bg-surface p-3 lg:rounded-control lg:border-0 lg:bg-transparent lg:px-2 lg:py-3"
      >
        <Icone className="mt-0.5 size-4 shrink-0 text-text-muted" aria-hidden />
        <span className="sr-only">{t.label}:</span>
        <span className="min-w-0 flex-1">
          <span className="block text-body font-semibold">{maskMoneyInText(insight.titulo)}</span>
          {/* no celular o bloco é pequeno: só o título (a seta leva ao detalhe) */}
          <span className="mt-0.5 block text-caption text-text-muted max-lg:hidden">{maskMoneyInText(insight.mensagem)}</span>
        </span>
      </Alvo>
    </li>
  )
}
