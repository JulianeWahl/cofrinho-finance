import { useEffect } from 'react'

import { useRoute } from '../lib/router'
import type { Route } from '../lib/router'
import { Overview } from '../pages/Overview'
import { CardsPage, CategoriesPage, InstallmentsPage, SubscriptionsPage } from '../pages/Pages'
import { TransactionsPage } from '../pages/Transactions'
import { AppShell, NAV } from './AppShell'
import { ScopeProvider } from './scope'

const PAGES: Record<Route, () => React.JSX.Element> = {
  '/': Overview,
  '/transacoes': TransactionsPage,
  '/cartoes': CardsPage,
  '/parcelas': InstallmentsPage,
  '/assinaturas': SubscriptionsPage,
  '/categorias': CategoriesPage,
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
