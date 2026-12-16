import type { ReactNode } from 'react'

import { useMe } from '../api/hooks'
import { href, useRoute } from '../lib/router'
import { AccountsPopover } from './AccountsPopover'
import { BottomBar } from './BottomBar'
import { routeTitle } from './nav'
import { Avatar, HideValuesButton, Sidebar } from './Sidebar'
import { useSidebar } from './useSidebar'

/**
 * A moldura do app: menu lateral recolhível (computador), topo com a central de
 * contas e barra inferior com as quatro seções (celular).
 */
export function AppShell({ children }: { children: ReactNode }) {
  const route = useRoute()
  const [fechado, alternar] = useSidebar()
  const me = useMe(true)

  return (
    <div className="min-h-dvh lg:flex">
      <a
        href="#conteudo"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('conteudo')?.focus()
        }}
        className="sr-only z-50 rounded-control bg-surface-overlay px-4 py-3 text-body font-semibold shadow-overlay focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Pular para o conteúdo
      </a>

      <Sidebar route={route} fechado={fechado} onToggle={alternar} />

      <div className="min-w-0 flex-1 overflow-x-clip pb-24 lg:pb-0">
        <header className="sticky top-0 z-30 border-b border-border bg-bg">
          <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6 lg:px-8">
            <a
              href={href('/config', { secao: 'perfil' })}
              aria-label={`Perfil e configurações${me.data?.nome ? ` de ${me.data.nome}` : ''}`}
              className="flex size-11 items-center justify-center rounded-full lg:hidden"
            >
              <Avatar nome={me.data?.nome} />
            </a>
            {/* no celular a barra inferior já diz a seção: o espaço fica para as contas */}
            <p className="min-w-0 flex-1 truncate text-title max-sm:invisible">{routeTitle(route)}</p>
            <span className="lg:hidden">
              <HideValuesButton compact />
            </span>
            <AccountsPopover />
          </div>
        </header>

        <main id="conteudo" tabIndex={-1} className="mx-auto max-w-6xl space-y-5 px-4 py-6 outline-none sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      <BottomBar route={route} />
    </div>
  )
}
