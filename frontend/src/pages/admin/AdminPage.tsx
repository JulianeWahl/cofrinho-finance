import type { JSX } from 'react'

import { useMe } from '../../api/hooks'
import { Spinner, TabPanel, Tabs } from '../../components/ui'
import { href, useRouteQuery } from '../../lib/router'
import { PaginaNaoEncontrada } from '../Avisos'
import { ConvitesECadastro } from './Convites'
import { Metricas } from './Metricas'
import { Registro } from './Registro'
import { Usuarios } from './Usuarios'

type Aba = 'metricas' | 'usuarios' | 'convites' | 'registro'

const ABAS: { id: Aba; label: string; Tela: () => JSX.Element }[] = [
  { id: 'metricas', label: 'Métricas', Tela: Metricas },
  { id: 'usuarios', label: 'Usuários', Tela: Usuarios },
  { id: 'convites', label: 'Convites e cadastro', Tela: ConvitesECadastro },
  { id: 'registro', label: 'Registro', Tela: Registro },
]

const PAINEL = 'admin-painel'

/**
 * Área de admin. Para quem não é admin, a tela simplesmente não existe ("não encontrada");
 * a proteção de verdade está no backend (403 em todo /api/admin).
 */
export function AdminPage() {
  const me = useMe(true)
  const q = useRouteQuery()
  if (me.isPending) return <Spinner />
  if (!me.data?.admin) return <PaginaNaoEncontrada />

  const pedida = q.get('aba')
  const aba = ABAS.find((a) => a.id === pedida) ?? ABAS[0]
  return (
    <div className="space-y-5">
      <h1 className="text-h1">Admin</h1>
      <Tabs
        label="Partes do Admin"
        panelId={PAINEL}
        active={aba.id}
        items={ABAS.map((a) => ({ id: a.id, label: a.label, href: href('/admin', a.id === 'metricas' ? {} : { aba: a.id }) }))}
      />
      <TabPanel panelId={PAINEL} active={aba.id}>
        <div className="space-y-5">
          <aba.Tela />
        </div>
      </TabPanel>
    </div>
  )
}
