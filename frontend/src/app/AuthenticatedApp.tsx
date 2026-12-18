import { useEffect, useLayoutEffect } from 'react'
import type { JSX } from 'react'

import { BotPage } from '../pages/BotPage'
import { PatrimonioPreview } from '../pages/previa/PatrimonioPreview'
import { PotesPreview } from '../pages/previa/PotesPreview'
import { ConfigPage } from '../pages/ConfigPage'
import { PanoramaPage } from '../pages/PanoramaPage'
import { useValuesHidden } from '../lib/privacy'
import { replaceHash, resolveRedirect, useRawHash, useRoute } from '../lib/router'
import type { Route } from '../lib/router'
import { AppShell } from './AppShell'
import { ConnectAccountProvider } from './connect/ConnectAccount'
import { routeTitle } from './nav'
import { ScopeProvider } from './scope'

const PAGES: Record<Route, () => JSX.Element> = {
  '/panorama': () => <PanoramaPage aba="visao-geral" />,
  '/panorama/extrato': () => <PanoramaPage aba="extrato" />,
  '/panorama/parcelas': () => <PanoramaPage aba="parcelas" />,
  '/panorama/assinaturas': () => <PanoramaPage aba="assinaturas" />,
  '/panorama/categorias': () => <PanoramaPage aba="categorias" />,
  '/panorama/cartoes': () => <PanoramaPage aba="cartoes" />,
  '/patrimonio': PatrimonioPreview,
  '/potes': PotesPreview,
  '/bot': BotPage,
  '/config': ConfigPage,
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
        <AppShell>{destino ? null : <Page />}</AppShell>
      </ConnectAccountProvider>
    </ScopeProvider>
  )
}
