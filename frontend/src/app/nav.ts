import type { ComponentType, SVGProps } from 'react'

import { IconBot, IconChart, IconCoins, IconJar } from '../components/icons'
import type { Route } from '../lib/router'

export interface Section {
  id: 'panorama' | 'patrimonio' | 'potes' | 'bot'
  label: string
  route: Route
  icon: ComponentType<SVGProps<SVGSVGElement>>
  /** Ainda não existe: a tela mostra "em breve". */
  soon?: boolean
}

/** As quatro seções do app (menu lateral e barra inferior do celular). */
export const SECTIONS: Section[] = [
  { id: 'panorama', label: 'Panorama', route: '/panorama', icon: IconChart },
  { id: 'patrimonio', label: 'Patrimônio', route: '/patrimonio', icon: IconCoins },
  { id: 'potes', label: 'Potes', route: '/potes', icon: IconJar },
  { id: 'bot', label: 'Bot', route: '/bot', icon: IconBot },
]

export type PanoramaTab = 'visao-geral' | 'extrato' | 'parcelas' | 'assinaturas' | 'categorias' | 'cartoes'

/** id da área das abas do Panorama (as abas ficam no topo, a área na página). */
export const PANORAMA_PANEL = 'panorama-painel'

/** Abas do Panorama, cada uma com endereço próprio. */
export const PANORAMA_TABS: { id: PanoramaTab; label: string; route: Route }[] = [
  { id: 'visao-geral', label: 'Visão geral', route: '/panorama' },
  { id: 'extrato', label: 'Extrato', route: '/panorama/extrato' },
  { id: 'parcelas', label: 'Parcelas', route: '/panorama/parcelas' },
  { id: 'assinaturas', label: 'Assinaturas', route: '/panorama/assinaturas' },
  { id: 'categorias', label: 'Categorias', route: '/panorama/categorias' },
  { id: 'cartoes', label: 'Cartões', route: '/panorama/cartoes' },
]

/** Seção do menu de uma rota; null (endereço que não existe) não marca nenhuma. */
export function sectionOf(route: Route | null): Section | undefined {
  if (!route) return undefined
  return SECTIONS.find((s) => route === s.route || route.startsWith(`${s.route}/`))
}

/** Nome da tela atual (título da aba do navegador e topo). */
export function routeTitle(route: Route): string {
  if (route === '/config') return 'Configurações'
  if (route === '/admin') return 'Admin'
  const tab = PANORAMA_TABS.find((t) => t.route === route)
  if (tab && route !== '/panorama') return tab.label
  return sectionOf(route)?.label ?? 'Cofrinho'
}
