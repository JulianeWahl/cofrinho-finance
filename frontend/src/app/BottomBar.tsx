import { useState } from 'react'
import type { ComponentType, SVGProps } from 'react'

import { useMe } from '../api/hooks'
import { Avatar } from '../components/Avatar'
import { IconCard, IconChart, IconList, IconMore, IconPlus, IconSettings, IconShield } from '../components/icons'
import { ThemeSwitch } from '../components/ThemeSwitch'
import { LancamentoRapido } from '../components/transactions/LancamentoRapido'
import { Dialog } from '../components/ui'
import { href } from '../lib/router'
import type { Route } from '../lib/router'
import { SECTIONS } from './nav'

type Posicao = 'panorama' | 'extrato' | 'cartoes' | 'mais'

/** Qual posição da barra acende em cada rota (null: endereço que não existe, nenhuma). */
// eslint-disable-next-line react-refresh/only-export-components
export function posicaoDaRota(route: Route | null): Posicao | undefined {
  if (!route) return undefined
  if (route === '/panorama/extrato') return 'extrato'
  if (route === '/panorama/cartoes') return 'cartoes'
  if (route === '/panorama' || route.startsWith('/panorama/')) return 'panorama'
  return 'mais'
}

/** As seções que não cabem na barra: ficam na folha "Mais". */
const MAIS: { label: string; route: Route; icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  ...SECTIONS.filter((s) => s.id !== 'panorama').map((s) => ({ label: s.label, route: s.route, icon: s.icon })),
  { label: 'Configurações', route: '/config', icon: IconSettings },
]

const itemClass = (ativo: boolean) =>
  `flex min-h-14 w-full flex-col items-center justify-center gap-0.5 pt-1.5 text-caption font-semibold transition-colors duration-fast ${
    ativo ? 'text-brand-text' : 'text-text-muted hover:text-text'
  }`

/**
 * Barra de baixo do celular: Panorama, Extrato, "+" (lançamento rápido), Cartões e
 * Mais (Patrimônio, Potes, Bot, Configurações, Admin para quem administra, e o tema). Alvos de 56px.
 */
export function BottomBar({ route }: { route: Route | null }) {
  const atual = posicaoDaRota(route)
  const [lancar, setLancar] = useState(false)
  const [mais, setMais] = useState(false)
  const me = useMe(true)
  const aqui = (r: Route) => route === r || !!route?.startsWith(`${r}/`)

  const link = (id: Posicao, label: string, rota: Route, Icone: ComponentType<SVGProps<SVGSVGElement>>) => (
    <li>
      <a href={href(rota)} aria-current={atual === id ? 'page' : undefined} className={itemClass(atual === id)}>
        <Icone className="size-5" />
        {label}
      </a>
    </li>
  )

  return (
    <>
      <nav aria-label="Seções" className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface pb-safe lg:hidden">
        <ul className="mx-auto grid max-w-md grid-cols-5 items-end">
          {link('panorama', 'Panorama', '/panorama', IconChart)}
          {link('extrato', 'Extrato', '/panorama/extrato', IconList)}
          <li className="flex justify-center">
            <button
              type="button"
              onClick={() => setLancar(true)}
              aria-label="Novo lançamento"
              aria-haspopup="dialog"
              className="-mt-5 mb-1.5 flex size-14 items-center justify-center rounded-full bg-brand text-on-brand shadow-raised transition-colors duration-fast hover:bg-brand-hover"
            >
              <IconPlus className="size-6" />
            </button>
          </li>
          {link('cartoes', 'Cartões', '/panorama/cartoes', IconCard)}
          <li>
            <button
              type="button"
              onClick={() => setMais(true)}
              aria-haspopup="dialog"
              aria-current={atual === 'mais' ? 'page' : undefined}
              className={itemClass(atual === 'mais')}
            >
              <IconMore className="size-5" />
              Mais
            </button>
          </li>
        </ul>
      </nav>

      <Dialog open={lancar} title="Novo lançamento" onClose={() => setLancar(false)}>
        <LancamentoRapido onDone={() => setLancar(false)} />
      </Dialog>

      <Dialog open={mais} title="Mais" onClose={() => setMais(false)}>
        <a
          href={href('/config', { secao: 'perfil' })}
          onClick={() => setMais(false)}
          className="mb-2 flex min-h-14 items-center gap-3 rounded-card bg-fill/60 p-3 hover:bg-fill"
        >
          <Avatar nome={me.data?.nome} avatar={me.data?.avatar} className="size-12 text-title" px={48} />
          <span className="min-w-0">
            <span className="block truncate text-body font-semibold">{me.data?.nome ?? '…'}</span>
            <span className="block truncate text-caption text-text-muted">Ver perfil</span>
          </span>
        </a>
        <ul className="divide-y divide-border">
          {(me.data?.admin ? [...MAIS, { label: 'Admin', route: '/admin' as Route, icon: IconShield }] : MAIS).map((s) => (
            <li key={s.route}>
              <a
                href={href(s.route)}
                onClick={() => setMais(false)}
                aria-current={aqui(s.route) ? 'page' : undefined}
                className={`flex min-h-14 items-center gap-3 text-body font-semibold hover:text-brand-text ${aqui(s.route) ? 'text-brand-text' : ''}`}
              >
                <s.icon className="size-5 text-text-muted" />
                {s.label}
              </a>
            </li>
          ))}
          <li className="flex min-h-14 items-center justify-between gap-3">
            <span className="text-body font-semibold">Tema escuro</span>
            <ThemeSwitch />
          </li>
        </ul>
      </Dialog>
    </>
  )
}
