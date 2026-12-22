import { lazy, Suspense, useEffect, useLayoutEffect } from 'react'
import type { JSX } from 'react'

import { Spinner } from '../components/ui'
import { useValuesHidden } from '../lib/privacy'
import { replaceHash, resolveRedirect, useRawHash, useRoute } from '../lib/router'
import type { Route } from '../lib/router'
import { AppShell } from './AppShell'
import { ConnectAccountProvider } from './connect/ConnectAccount'
import { routeTitle } from './nav'
import { ScopeProvider } from './scope'

// Cada tela é baixada só quando é aberta (o Recharts vem junto com quem usa).
const PanoramaPage = lazy(() => import('../pages/PanoramaPage').then((m) => ({ default: m.PanoramaPage })))
const PatrimonioPage = lazy(() => import('../pages/PatrimonioPage').then((m) => ({ default: m.PatrimonioPage })))
const PotesPage = lazy(() => import('../pages/PotesPage').then((m) => ({ default: m.PotesPage })))
const BotPage = lazy(() => import('../pages/BotPage').then((m) => ({ default: m.BotPage })))
const ConfigPage = lazy(() => import('../pages/ConfigPage').then((m) => ({ default: m.ConfigPage })))

const PAGES: Record<Route, () => JSX.Element> = {
  '/panorama': () => <PanoramaPage aba="visao-geral" />,
  '/panorama/extrato': () => <PanoramaPage aba="extrato" />,
  '/panorama/parcelas': () => <PanoramaPage aba="parcelas" />,
  '/panorama/assinaturas': () => <PanoramaPage aba="assinaturas" />,
  '/panorama/categorias': () => <PanoramaPage aba="categorias" />,
  '/panorama/cartoes': () => <PanoramaPage aba="cartoes" />,
  '/patrimonio': () => <PatrimonioPage />,
  '/potes': () => <PotesPage />,
  '/bot': () => <BotPage />,
  '/config': () => <ConfigPage />,
}

export default function AuthenticatedApp() {
  const route = useRoute()
  const hash = useRawHash()
  const destino = resolveRedirect(hash)
  // "esconder valores" re-renderiza tudo: o formatMoney também respeita
  useValuesHidden()

  // endereço antigo (#/transacoes…) → novo, sem deixar o antigo no histórico
  useLayoutEffect(() => {
    if (destino) replaceHash(destino)
  }, [destino])

  useEffect(() => {
    const titulo = routeTitle(route)
    document.title = titulo === 'cofrinho' ? 'cofrinho' : `${titulo} · cofrinho`
  }, [route])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [route])

  const Page = PAGES[route]
  return (
    <ScopeProvider>
      <ConnectAccountProvider>
        <AppShell>{destino ? null : <Suspense fallback={<Spinner />}><Page /></Suspense>}</AppShell>
      </ConnectAccountProvider>
    </ScopeProvider>
  )
}
