import type { JSX } from 'react'

import { PANORAMA_TABS } from '../app/nav'
import type { PanoramaTab } from '../app/nav'
import { TabPanel, Tabs } from '../components/ui'
import { href } from '../lib/router'
import { CardsPage } from './CardsPage'
import { CategoriesPage } from './CategoriesPage'
import { InstallmentsPage } from './InstallmentsPage'
import { Overview } from './Overview'
import { SubscriptionsPage } from './SubscriptionsPage'
import { TransactionsPage } from './Transactions'

const CONTEUDO: Record<PanoramaTab, () => JSX.Element> = {
  'visao-geral': Overview,
  extrato: TransactionsPage,
  parcelas: InstallmentsPage,
  assinaturas: SubscriptionsPage,
  categorias: CategoriesPage,
  cartoes: CardsPage,
}

const PAINEL = 'panorama-painel'

/** Panorama: o mês em abas, cada uma com endereço próprio (#/panorama/extrato…). */
export function PanoramaPage({ aba }: { aba: PanoramaTab }) {
  const Conteudo = CONTEUDO[aba]
  return (
    <>
      <Tabs
        label="Panorama"
        panelId={PAINEL}
        active={aba}
        items={PANORAMA_TABS.map((t) => ({ id: t.id, label: t.label, href: href(t.route) }))}
      />
      <TabPanel panelId={PAINEL} active={aba}>
        <Conteudo />
      </TabPanel>
    </>
  )
}
