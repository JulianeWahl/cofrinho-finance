import type { JSX } from 'react'

import { PANORAMA_PANEL } from '../app/nav'
import type { PanoramaTab } from '../app/nav'
import { TabPanel } from '../components/ui'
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

/**
 * Panorama: o mês em abas, cada uma com endereço próprio (#/panorama/extrato…).
 * As abas ficam fixas na barra do topo (AppShell); aqui só a área da aba ativa.
 */
export function PanoramaPage({ aba }: { aba: PanoramaTab }) {
  const Conteudo = CONTEUDO[aba]
  return (
    <TabPanel panelId={PANORAMA_PANEL} active={aba}>
      <Conteudo />
    </TabPanel>
  )
}
