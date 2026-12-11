import { useSyncExternalStore } from 'react'

/**
 * Rotas pelo hash da URL (#/transacoes?cat=3&mes=2026-12). Simples e não exige
 * configuração no nginx/Traefik: qualquer recarga cai no index.html.
 */
export const ROUTES = ['/', '/transacoes', '/cartoes', '/parcelas', '/assinaturas', '/categorias', '/importar', '/config'] as const
export type Route = (typeof ROUTES)[number]

function hash(): string {
  return window.location.hash.replace(/^#/, '')
}

function current(): Route {
  const path = hash().split('?')[0] || '/'
  return (ROUTES as readonly string[]).includes(path) ? (path as Route) : '/'
}

function subscribe(cb: () => void) {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, current)
}

/** Parâmetros depois do "?" no hash (string estável para o useSyncExternalStore). */
export function useRouteQuery(): URLSearchParams {
  const q = useSyncExternalStore(subscribe, () => hash().split('?')[1] ?? '')
  return new URLSearchParams(q)
}

export function href(route: Route, params?: Record<string, string | number | undefined>): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params ?? {})) if (v !== undefined && v !== '') q.set(k, String(v))
  const s = q.toString()
  return `#${route}${s ? `?${s}` : ''}`
}

/** Troca os parâmetros da rota atual sem criar entrada nova no histórico. */
export function replaceQuery(params: Record<string, string | number | undefined>) {
  const url = `${window.location.pathname}${window.location.search}${href(current(), params)}`
  window.history.replaceState(null, '', url)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}
