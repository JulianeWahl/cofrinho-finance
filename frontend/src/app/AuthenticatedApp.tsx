import { useEffect } from 'react'

import { useRoute } from '../lib/router'
import type { Route } from '../lib/router'
import { Overview } from '../pages/Overview'
import { CardsPage } from '../pages/CardsPage'
import { ConfigPage } from '../pages/ConfigPage'
import { InstallmentsPage } from '../pages/InstallmentsPage'
import { SubscriptionsPage } from '../pages/SubscriptionsPage'
import { TransactionsPage } from '../pages/Transactions'
import { AppShell, NAV } from './AppShell'
import { ScopeProvider } from './scope'

const PAGES: Record<Route, () => React.JSX.Element> = {
  '/': Overview,
  '/transacoes': TransactionsPage,
  '/cartoes': CardsPage,
  '/parcelas': InstallmentsPage,
  '/assinaturas': SubscriptionsPage,
  '/categorias': () => <Redirect to="#/config?secao=categorias" />,
  '/importar': () => <Redirect to="#/config?secao=importar" />,
  '/config': ConfigPage,
}

/** Endereços antigos (#/categorias, #/importar) viraram seções das configurações. */
function Redirect({ to }: { to: string }) {
  useEffect(() => {
    const extra = window.location.hash.split('?')[1]
    window.location.replace(`${to}${extra ? `&${extra}` : ''}`)
  }, [to])
  return <></>
}

export default function AuthenticatedApp() {
  const route = useRoute()
  const Page = PAGES[route]

  useEffect(() => {
    const label = NAV.find((n) => n.route === route)?.label
    document.title = route === '/' || !label ? 'cofrinho' : `${label} · cofrinho`
    window.scrollTo({ top: 0 })
  }, [route])

  return (
    <ScopeProvider>
      <AppShell>
        <Page />
      </AppShell>
    </ScopeProvider>
  )
}
