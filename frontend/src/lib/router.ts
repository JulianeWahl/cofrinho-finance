import { useSyncExternalStore } from 'react'

/**
 * Rotas pelo hash da URL (#/transacoes). Simples e não exige configuração no
 * nginx/Traefik: qualquer recarga cai no index.html.
 */
export const ROUTES = ['/', '/transacoes', '/cartoes', '/parcelas', '/assinaturas', '/categorias'] as const
export type Route = (typeof ROUTES)[number]

function current(): Route {
  const path = window.location.hash.replace(/^#/, '') || '/'
  return (ROUTES as readonly string[]).includes(path) ? (path as Route) : '/'
}

function subscribe(cb: () => void) {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, current)
}

export function href(route: Route): string {
  return `#${route}`
}
