import { lazy, Suspense, useEffect, useLayoutEffect } from 'react'
import type { JSX } from 'react'

import { useMe } from '../api/hooks'
import { Spinner } from '../components/ui'
import { useValuesHidden } from '../lib/privacy'
import { naoEncontrada, replaceHash, resolveRedirect, useRawHash, useRoute } from '../lib/router'
import type { Route } from '../lib/router'
import { ErroDaPagina, PaginaNaoEncontrada } from '../pages/Avisos'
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
const AdminPage = lazy(() => import('../pages/admin/AdminPage').then((m) => ({ default: m.AdminPage })))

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
  '/admin': () => <AdminPage />,
}

export default function AuthenticatedApp() {
  const route = useRoute()
  const hash = useRawHash()
  const destino = resolveRedirect(hash)
  const me = useMe(true)
  // para quem não é admin, /admin não existe (nem no título da aba)
  const perdido = naoEncontrada(hash) || (route === '/admin' && !!me.data && !me.data.admin)
  // "esconder valores" re-renderiza tudo: o formatMoney também respeita
  useValuesHidden()

  // endereço antigo (#/transacoes…) → novo, sem deixar o antigo no histórico
  useLayoutEffect(() => {
    if (destino) replaceHash(destino)
  }, [destino])

  useEffect(() => {
    const titulo = perdido ? 'Página não encontrada' : routeTitle(route)
    document.title = titulo === 'Cofrinho' ? 'Cofrinho' : `${titulo} · Cofrinho`
  }, [route, perdido])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [route])

  const Page = PAGES[route]
  return (
    <ScopeProvider>
      <ConnectAccountProvider>
        <AppShell>
          {destino ? null : perdido ? (
            <PaginaNaoEncontrada />
          ) : (
            // erro numa tela mostra "Algo deu errado"; trocar de tela tenta de novo
            <ErroDaPagina key={route}>
              <Suspense fallback={<Spinner />}>
                <Page />
              </Suspense>
            </ErroDaPagina>
          )}
        </AppShell>
      </ConnectAccountProvider>
    </ScopeProvider>
  )
}
