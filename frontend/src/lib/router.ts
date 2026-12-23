import { useSyncExternalStore } from 'react'

/**
 * Rotas pelo hash da URL (#/panorama/extrato?cat=3&mes=2026-12). Simples e não exige
 * configuração no nginx/Traefik: qualquer recarga cai no index.html.
 */
export const ROUTES = [
  '/panorama',
  '/panorama/extrato',
  '/panorama/parcelas',
  '/panorama/assinaturas',
  '/panorama/categorias',
  '/panorama/cartoes',
  '/patrimonio',
  '/potes',
  '/bot',
  '/config',
  '/admin',
] as const
export type Route = (typeof ROUTES)[number]

/** Endereços antigos → novos (o "?…" de antes é mantido). */
const ANTIGAS: Record<string, string> = {
  '': '/panorama',
  '/': '/panorama',
  '/transacoes': '/panorama/extrato',
  '/parcelas': '/panorama/parcelas',
  '/assinaturas': '/panorama/assinaturas',
  '/cartoes': '/panorama/cartoes',
  '/categorias': '/panorama/categorias',
  '/importar': '/config?secao=importar',
}

/** Seções que saíram das configurações e viraram telas. */
const SECOES_MOVIDAS: Record<string, string> = {
  categorias: '/panorama/categorias',
  telegram: '/bot',
  convites: '/admin?aba=convites',
}

function juntar(destino: string, params: URLSearchParams): string {
  const [path, q] = destino.split('?')
  const todos = new URLSearchParams(q)
  params.forEach((v, k) => todos.set(k, v))
  const s = todos.toString()
  return s ? `${path}?${s}` : path
}

/** Endereço que não é rota nem endereço antigo: mostra "Página não encontrada". */
export function naoEncontrada(hashSemCerquilha: string): boolean {
  const path = hashSemCerquilha.split('?')[0]
  return !(ROUTES as readonly string[]).includes(path) && !(path in ANTIGAS)
}

/**
 * Para onde um hash antigo deve ir; null se já é uma rota válida ou se é desconhecido
 * (esse vira "Página não encontrada"). Ex.: "/transacoes?cat=3" → "/panorama/extrato?cat=3".
 */
export function resolveRedirect(hashSemCerquilha: string): string | null {
  const [path, q = ''] = hashSemCerquilha.split('?')
  const params = new URLSearchParams(q)

  if (path === '/config') {
    const destino = SECOES_MOVIDAS[params.get('secao') ?? '']
    if (!destino) return null
    params.delete('secao')
    return juntar(destino, params)
  }
  if ((ROUTES as readonly string[]).includes(path)) return null
  if (path in ANTIGAS) return juntar(ANTIGAS[path], params)
  return null
}

function hash(): string {
  return window.location.hash.replace(/^#/, '')
}

function current(): Route {
  const path = hash().split('?')[0]
  return (ROUTES as readonly string[]).includes(path) ? (path as Route) : '/panorama'
}

function subscribe(cb: () => void) {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, current)
}

/** Hash bruto (sem "#"), para quem precisa ver os parâmetros e a rota juntos. */
export function useRawHash(): string {
  return useSyncExternalStore(subscribe, hash)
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

/** Troca o endereço sem criar entrada nova no histórico (o botão voltar pula o antigo). */
export function replaceHash(destino: string) {
  const url = `${window.location.pathname}${window.location.search}#${destino}`
  window.history.replaceState(null, '', url)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

/** Troca os parâmetros da rota atual sem criar entrada nova no histórico. */
export function replaceQuery(params: Record<string, string | number | undefined>) {
  replaceHash(href(current(), params).slice(1))
}
