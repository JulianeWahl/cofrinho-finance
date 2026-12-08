import type { ComponentType, ReactNode, SVGProps } from 'react'

import { useMe } from '../api/hooks'
import type { DisplayCurrency } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import {
  IconCard,
  IconHome,
  IconImport,
  IconInstallments,
  IconList,
  IconLogout,
  IconMonitor,
  IconMoon,
  IconRepeat,
  IconSun,
  IconTag,
} from '../components/icons'
import { Logo } from '../components/Logo'
import { Segmented, Select } from '../components/ui'
import { formatMoney } from '../lib/money'
import { href, useRoute } from '../lib/router'
import type { Route } from '../lib/router'
import { setThemePreference, useTheme } from '../lib/theme'
import type { ThemePreference } from '../lib/theme'
import { parseScopeKey, scopeKey, useScope } from './scope'

interface NavItem {
  route: Route
  label: string
  short: string
  icon: ComponentType<SVGProps<SVGSVGElement>>
  /** fora da barra de baixo do celular (que só cabe 6) */
  desktopOnly?: boolean
}

export const NAV: NavItem[] = [
  { route: '/', label: 'Visão geral', short: 'Início', icon: IconHome },
  { route: '/transacoes', label: 'Transações', short: 'Extrato', icon: IconList },
  { route: '/cartoes', label: 'Cartões', short: 'Cartões', icon: IconCard },
  { route: '/parcelas', label: 'Parcelamentos', short: 'Parcelas', icon: IconInstallments },
  { route: '/assinaturas', label: 'Assinaturas', short: 'Assinaturas', icon: IconRepeat },
  { route: '/categorias', label: 'Categorias', short: 'Categorias', icon: IconTag },
  { route: '/importar', label: 'Importar', short: 'Importar', icon: IconImport, desktopOnly: true },
]

const MOEDA_NOME = { BRL: 'reais', EUR: 'euros' } as const

export function AppShell({ children }: { children: ReactNode }) {
  const route = useRoute()
  const { logout } = useAuth()
  const me = useMe(true)

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[256px_1fr]">
      {/* menu lateral (telas grandes) */}
      <div className="hidden border-r border-line bg-surface lg:block">
      <aside className="sticky top-0 flex h-dvh flex-col px-4 py-6">
        <a href={href('/')} className="px-2">
          <Logo />
        </a>
        <nav aria-label="Principal" className="mt-8 flex flex-col gap-1">
          {NAV.map((item) => {
            const active = item.route === route
            return (
              <a
                key={item.route}
                href={href(item.route)}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                  active ? 'bg-brand-soft text-brand-strong' : 'text-muted hover:bg-surface-2 hover:text-ink'
                }`}
              >
                <item.icon />
                {item.label}
              </a>
            )
          })}
        </nav>

        <div className="mt-auto space-y-4">
          <ThemeSwitch />
          <div className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2.5">
            <span className="flex size-8 items-center justify-center rounded-full bg-brand text-sm font-bold text-on-brand">
              {(me.data?.nome ?? '?').slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{me.data?.nome ?? '…'}</span>
              <span className="block truncate text-[11px] text-muted">{me.data?.email}</span>
            </span>
            <button
              type="button"
              onClick={logout}
              title="Sair"
              aria-label="Sair"
              className="rounded-lg p-1.5 text-muted hover:bg-surface hover:text-ink"
            >
              <IconLogout />
            </button>
          </div>
        </div>
      </aside>
      </div>

      <div className="min-w-0 pb-24 lg:pb-0">
        {/* topo (telas pequenas) */}
        <header className="flex items-center justify-between border-b border-line bg-surface px-4 py-3 lg:hidden">
          <a href={href('/')}>
            <Logo compact />
          </a>
          <div className="flex items-center gap-2">
            <ThemeSwitch compact />
            <button
              type="button"
              onClick={logout}
              aria-label="Sair"
              className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-ink"
            >
              <IconLogout />
            </button>
          </div>
        </header>

        <ScopeBar />

        <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>

      {/* navegação de baixo (telas pequenas) */}
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-6 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        {NAV.filter((item) => !item.desktopOnly).map((item) => {
          const active = item.route === route
          return (
            <a
              key={item.route}
              href={href(item.route)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold ${
                active ? 'text-brand' : 'text-muted'
              }`}
            >
              <item.icon />
              <span className="max-w-full truncate px-0.5">{item.short}</span>
            </a>
          )
        })}
      </nav>
    </div>
  )
}

/** Escolha de conta/moeda e da moeda de exibição, no topo de todas as páginas. */
function ScopeBar() {
  const { accounts, moedas, scope, setScope, display, setDisplay } = useScope()
  if (accounts.length === 0) return null
  return (
    <div className="sticky top-0 z-10 border-b border-line bg-bg/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-end gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <Select
          label="Vendo"
          value={scopeKey(scope)}
          onChange={(e) => setScope(parseScopeKey(e.target.value))}
          className="min-w-52 flex-1 sm:flex-none"
        >
          <optgroup label="Todas as contas">
            {moedas.map((m) => (
              <option key={m} value={`moeda:${m}`}>
                Todas em {MOEDA_NOME[m]} ({m})
              </option>
            ))}
          </optgroup>
          <optgroup label="Uma conta">
            {accounts.map((a) => (
              <option key={a.id} value={`conta:${a.id}`}>
                {a.tipo === 'CARTAO' ? '💳 ' : ''}
                {a.nome} · {formatMoney(a.saldoAtual, a.moeda)}
              </option>
            ))}
          </optgroup>
        </Select>
        <Select label="Exibir em" value={display} onChange={(e) => setDisplay(e.target.value as DisplayCurrency)}>
          <option value="BRL">R$ (BRL)</option>
          <option value="EUR">€ (EUR)</option>
          <option value="USD">US$ (USD)</option>
        </Select>
      </div>
    </div>
  )
}

function ThemeSwitch({ compact = false }: { compact?: boolean }) {
  const { preference } = useTheme()
  const options: { value: ThemePreference; label: ReactNode; title: string }[] = [
    { value: 'light', label: <IconSun className="size-4" />, title: 'Claro' },
    { value: 'system', label: <IconMonitor className="size-4" />, title: 'Igual ao sistema' },
    { value: 'dark', label: <IconMoon className="size-4" />, title: 'Escuro' },
  ]
  return (
    <div className={compact ? '' : 'flex items-center justify-between px-1'}>
      {!compact && <span className="text-xs font-semibold text-muted">Tema</span>}
      <Segmented label="Tema" value={preference} options={options} onChange={setThemePreference} />
    </div>
  )
}
