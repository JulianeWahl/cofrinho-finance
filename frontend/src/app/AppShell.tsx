import type { ReactNode } from 'react'

import { useMe } from '../api/hooks'
import { Tabs } from '../components/ui'
import { href, naoEncontrada, useRawHash, useRoute } from '../lib/router'
import { Avatar } from '../components/Avatar'
import { AccountsPopover } from './AccountsPopover'
import { MoedaTabs } from './MoedaTabs'
import { TourBoasVindas } from '../components/tour/TourBoasVindas'
import { BottomBar } from './BottomBar'
import { PANORAMA_PANEL, PANORAMA_TABS, routeTitle } from './nav'
import { HideValuesButton } from '../components/HideValuesButton'
import { Sidebar } from './Sidebar'
import { CatMark } from '../components/Logo'
import { useSidebar } from './useSidebar'

/**
 * A moldura do app: menu lateral recolhível (computador), topo com a central de
 * contas e barra inferior com as quatro seções (celular).
 */
export function AppShell({ children }: { children: ReactNode }) {
  // endereço que não existe: nada fica selecionado no menu nem nas abas
  const rota = useRoute()
  const route = naoEncontrada(useRawHash()) ? null : rota
  const [fechado, alternar] = useSidebar()
  const me = useMe(true)
  const aba = route ? PANORAMA_TABS.find((t) => t.route === route)?.id : undefined
  // as abas de moeda valem onde há dinheiro na tela
  const comMoeda = !!route && (route.startsWith('/panorama') || route === '/patrimonio' || route === '/potes')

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
      {me.data?.tourVisto === false && <TourBoasVindas nome={me.data.nome.split(' ')[0]} />}

      <div className="min-w-0 flex-1 overflow-x-clip pb-24 lg:pb-0">
        <header className="sticky top-0 z-30 border-b border-border bg-bg">
          {/* no computador: abas no centro e contas à direita; no celular as abas descem para uma 2ª linha */}
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-1 gap-y-2 px-3 py-2.5 sm:gap-x-2 sm:px-6 lg:h-16 lg:flex-nowrap lg:px-8 lg:py-0">
            {/* celular: a marca no lugar do avatar (perfil e o resto ficam no "Mais" da barra de baixo) */}
            <a href={href('/panorama')} aria-label="Cofrinho, ir para o Panorama" className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-control lg:hidden">
              <CatMark className="size-7 shrink-0" />
              <span className="text-title font-extrabold tracking-tight">Cofrinho</span>
            </a>
            {aba ? (
              <>
                <span className="flex-1 lg:hidden" />
                <div className="order-last flex min-w-0 basis-full lg:order-none lg:flex-1 lg:basis-auto lg:justify-center">
                  <Tabs
                    label="Panorama"
                    panelId={PANORAMA_PANEL}
                    active={aba}
                    items={PANORAMA_TABS.map((t) => ({ id: t.id, label: t.label, href: href(t.route) }))}
                  />
                </div>
              </>
            ) : (
              // no celular a barra inferior já diz a seção: o espaço fica para as contas
              <p className="min-w-0 flex-1 truncate text-title max-lg:invisible">{route ? routeTitle(route) : 'Página não encontrada'}</p>
            )}
            {comMoeda && <MoedaTabs />}
            <HideValuesButton />
            <AccountsPopover />
            {/* computador: o gatinho leva ao perfil (no celular ele fica no "Mais") */}
            <a
              href={href('/config', { secao: 'perfil' })}
              aria-label={`Perfil de ${me.data?.nome ?? 'você'}`}
              className="ml-1 hidden size-10 shrink-0 items-center justify-center rounded-full transition-transform duration-fast hover:scale-105 lg:flex"
            >
              <Avatar nome={me.data?.nome} avatar={me.data?.avatar} className="size-10 text-body" px={40} />
            </a>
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
