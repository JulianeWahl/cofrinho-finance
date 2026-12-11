import { useEffect, useRef, useState } from 'react'
import type { ComponentType, ReactNode, SVGProps } from 'react'

import { useApiMutation, useMe, useOpenFinance } from '../api/hooks'
import type { DisplayCurrency, Sincronizacao } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { ThemeToggle } from '../components/fancy/ThemeToggle'
import {
  IconBank,
  IconCard,
  IconHome,
  IconInstallments,
  IconList,
  IconLogout,
  IconPanel,
  IconPlus,
  IconRepeat,
  IconSettings,
  IconSync,
  IconWallet,
} from '../components/icons'
import { Logo, PiggyMark } from '../components/Logo'
import { Select } from '../components/ui'
import { formatMoney } from '../lib/money'
import { href, useRoute } from '../lib/router'
import type { Route } from '../lib/router'
import { usePersistentState } from '../lib/usePersistentState'
import { parseScopeKey, scopeKey, useScope } from './scope'

interface NavItem {
  route: Route
  label: string
  short: string
  icon: ComponentType<SVGProps<SVGSVGElement>>
}

/** Abas do painel (topo no computador, barra flutuante no celular). */
export const TABS: NavItem[] = [
  { route: '/', label: 'Visão geral', short: 'Início', icon: IconHome },
  { route: '/transacoes', label: 'Transações', short: 'Extrato', icon: IconList },
  { route: '/parcelas', label: 'Parcelamentos', short: 'Parcelas', icon: IconInstallments },
  { route: '/assinaturas', label: 'Assinaturas', short: 'Assinaturas', icon: IconRepeat },
  { route: '/cartoes', label: 'Cartões', short: 'Cartões', icon: IconCard },
]

/** Todas as telas com nome (usado também no título da aba do navegador). */
export const NAV: NavItem[] = [
  ...TABS,
  { route: '/config', label: 'Configurações', short: 'Ajustes', icon: IconSettings },
]

const NO_PAINEL = new Set<Route>(TABS.map((t) => t.route))

const MOEDA_NOME = { BRL: 'reais', EUR: 'euros' } as const

function Avatar({ nome, className = 'size-8 text-sm' }: { nome?: string; className?: string }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-[#7c3aed] font-bold text-white ${className}`}
    >
      {(nome ?? '?').slice(0, 1).toUpperCase()}
    </span>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const route = useRoute()
  const { logout } = useAuth()
  const me = useMe(true)
  const [fechado, setFechado] = usePersistentState('cf.sidebar.fechado', false)

  const side: { label: string; icon: NavItem['icon']; to: string; active: boolean }[] = [
    { label: 'Início', icon: IconHome, to: href('/'), active: NO_PAINEL.has(route) },
    { label: 'Conectar contas', icon: IconBank, to: href('/config', { secao: 'importar', aba: 'banco' }), active: false },
    { label: 'Configurações', icon: IconSettings, to: href('/config'), active: route === '/config' },
  ]

  return (
    <div className={`min-h-dvh lg:grid ${fechado ? 'lg:grid-cols-[76px_1fr]' : 'lg:grid-cols-[248px_1fr]'}`}>
      {/* menu lateral (telas grandes) */}
      <div className="hidden border-r border-line bg-bg lg:block">
        <aside className="sticky top-0 flex h-dvh flex-col px-3 py-5">
          <div className={`flex items-center ${fechado ? 'flex-col gap-3' : 'justify-between px-2'}`}>
            <a href={href('/')} aria-label="cofrinho — início">
              {fechado ? <PiggyMark className="size-9" /> : <Logo />}
            </a>
            <button
              type="button"
              onClick={() => setFechado(!fechado)}
              aria-label={fechado ? 'Abrir menu' : 'Recolher menu'}
              title={fechado ? 'Abrir menu' : 'Recolher menu'}
              className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-ink"
            >
              <IconPanel />
            </button>
          </div>

          <nav aria-label="Menu" className="mt-8 flex flex-col gap-1">
            {side.map((item) => (
              <a
                key={item.label}
                href={item.to}
                title={fechado ? item.label : undefined}
                aria-current={item.active ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                  fechado ? 'justify-center' : ''
                } ${item.active ? 'bg-surface-2 text-ink' : 'text-muted hover:bg-surface-2 hover:text-ink'}`}
              >
                <item.icon className={`size-5 shrink-0 ${item.active ? 'text-brand' : ''}`} />
                {!fechado && item.label}
              </a>
            ))}
          </nav>

          <div className="mt-auto space-y-3">
            <div className={`flex items-center ${fechado ? 'justify-center' : 'justify-between px-2'}`}>
              {!fechado && <span className="text-xs font-semibold text-muted">Tema</span>}
              <ThemeToggle />
            </div>
            <div
              className={`flex items-center gap-3 rounded-2xl border border-line bg-surface px-2.5 py-2 ${
                fechado ? 'flex-col' : ''
              }`}
            >
              <a href={href('/config', { secao: 'perfil' })} title="Perfil" className="shrink-0">
                <Avatar nome={me.data?.nome} />
              </a>
              {!fechado && (
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{me.data?.nome ?? '…'}</span>
                  <span className="block truncate text-[11px] text-muted">{me.data?.email}</span>
                </span>
              )}
              <button
                type="button"
                onClick={logout}
                title="Sair"
                aria-label="Sair"
                className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-ink"
              >
                <IconLogout />
              </button>
            </div>
          </div>
        </aside>
      </div>

      <div className="min-w-0 overflow-x-clip pb-28 lg:pb-0">
        {/* topo: abas no meio e contas à direita (computador); avatar e contas (celular) */}
        <header className="sticky top-0 z-30 border-b border-line/60 bg-bg/80 backdrop-blur-xl">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <a href={href('/config', { secao: 'perfil' })} aria-label="Perfil e configurações" className="lg:hidden">
              <Avatar nome={me.data?.nome} className="size-9 text-sm" />
            </a>
            <div className="flex-1 lg:hidden" />
            <nav aria-label="Painel" className="hidden flex-1 justify-center lg:flex">
              <div className="flex gap-1 rounded-full border border-line bg-surface p-1">
                {TABS.map((t) => {
                  const active = t.route === route
                  return (
                    <a
                      key={t.route}
                      href={href(t.route)}
                      aria-current={active ? 'page' : undefined}
                      className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                        active ? 'bg-ink text-bg' : 'text-muted hover:text-ink'
                      }`}
                    >
                      {t.label}
                    </a>
                  )
                })}
              </div>
            </nav>
            <AccountsMenu />
          </div>
        </header>

        <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>

      {/* barra flutuante (telas pequenas) */}
      <nav
        aria-label="Painel"
        className="fixed inset-x-5 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-xs items-center justify-between rounded-full border border-line bg-surface/90 p-1.5 shadow-[0_10px_40px_rgb(0_0_0/0.35)] backdrop-blur-xl lg:hidden"
      >
        {TABS.map((t) => {
          const active = t.route === route
          return (
            <a
              key={t.route}
              href={href(t.route)}
              aria-current={active ? 'page' : undefined}
              aria-label={t.label}
              title={t.label}
              className={`flex h-11 flex-1 items-center justify-center rounded-full transition-colors ${
                active ? 'bg-brand text-on-brand' : 'text-muted hover:text-ink'
              }`}
            >
              <t.icon />
            </a>
          )
        })}
      </nav>
    </div>
  )
}

/** Botão "Contas" do topo: o que estou vendo, saldos, conexões com o banco e atalhos. */
function AccountsMenu() {
  const { accounts, moedas, scope, setScope, display, setDisplay } = useScope()
  const [aberto, setAberto] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!aberto) return
    const fora = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setAberto(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false)
    document.addEventListener('pointerdown', fora)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', fora)
      document.removeEventListener('keydown', esc)
    }
  }, [aberto])

  const rotulo =
    scope.kind === 'account'
      ? (accounts.find((a) => a.id === scope.id)?.nome ?? 'Conta')
      : accounts.length === 0
        ? 'Contas'
        : `Todas em ${MOEDA_NOME[scope.moeda]}`

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setAberto(!aberto)}
        aria-expanded={aberto}
        aria-haspopup="dialog"
        className="flex h-9 items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-sm font-semibold hover:bg-surface-2"
      >
        <IconWallet className="size-4 text-brand" />
        <span className="max-w-36 truncate">{rotulo}</span>
      </button>

      {aberto && (
        <div
          role="dialog"
          aria-label="Contas"
          // fecha ao seguir um link de dentro
          onClick={(e) => (e.target as HTMLElement).closest('a') && setAberto(false)}
          className="fixed inset-x-3 top-16 z-40 max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-3xl border border-line bg-surface p-4 shadow-2xl sm:absolute sm:inset-x-auto sm:top-12 sm:right-0 sm:w-96"
        >
          {accounts.length > 0 && (
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <Select label="Vendo" value={scopeKey(scope)} onChange={(e) => setScope(parseScopeKey(e.target.value))}>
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
                      {a.nome}
                    </option>
                  ))}
                </optgroup>
              </Select>
              <Select label="Exibir em" value={display} onChange={(e) => setDisplay(e.target.value as DisplayCurrency)}>
                <option value="BRL">R$</option>
                <option value="EUR">€</option>
                <option value="USD">US$</option>
              </Select>
            </div>
          )}

          <p className="mt-4 mb-1.5 px-1 text-[11px] font-bold tracking-wider text-muted uppercase">Contas</p>
          {accounts.length === 0 ? (
            <p className="px-1 text-sm text-muted">Nenhuma conta ainda.</p>
          ) : (
            <ul className="space-y-0.5">
              {accounts.map((a) => {
                const ativa = scope.kind === 'account' && scope.id === a.id
                return (
                  <li key={a.id}>
                    <button
                      type="button"
                      onClick={() => setScope({ kind: 'account', id: a.id })}
                      className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-surface-2 ${
                        ativa ? 'bg-surface-2' : ''
                      }`}
                    >
                      <span className="flex size-8 items-center justify-center rounded-full bg-surface-2 text-muted">
                        {a.tipo === 'CARTAO' ? <IconCard className="size-4" /> : <IconWallet className="size-4" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{a.nome}</span>
                        <span className="block truncate text-[11px] text-muted">{a.instituicao ?? a.moeda}</span>
                      </span>
                      <span
                        className={`text-sm font-semibold tabular-nums ${a.saldoAtual < 0 ? 'text-negative' : ''}`}
                      >
                        {formatMoney(a.saldoAtual, a.moeda)}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}

          <Conexoes />

          <div className="mt-4 grid grid-cols-2 gap-2">
            <a
              href={href('/config', { secao: 'contas', nova: 1 })}
              className="flex h-10 items-center justify-center gap-1.5 rounded-full bg-ink text-sm font-semibold text-bg"
            >
              <IconPlus className="size-4" /> Adicionar conta
            </a>
            <a
              href={href('/config', { secao: 'importar', aba: 'banco' })}
              className="flex h-10 items-center justify-center gap-1.5 rounded-full border border-line text-sm font-semibold hover:bg-surface-2"
            >
              <IconBank className="size-4" /> Conectar banco
            </a>
          </div>
        </div>
      )}
    </div>
  )
}

function Conexoes() {
  const of = useOpenFinance()
  const sincronizar = useApiMutation<{ id: number }, Sincronizacao>('POST', (b) => `/open-finance/conexoes/${b.id}/sincronizar`)
  const conexoes = of.data?.conexoes ?? []
  if (!of.data?.configurado || conexoes.length === 0) return null

  return (
    <>
      <p className="mt-4 mb-1.5 px-1 text-[11px] font-bold tracking-wider text-muted uppercase">Conexões</p>
      <ul className="space-y-0.5">
        {conexoes.map((c) => {
          const rodando = sincronizar.isPending && sincronizar.variables?.id === c.id
          return (
            <li key={c.id} className="flex items-center gap-3 rounded-xl px-2 py-2">
              <span className="flex size-8 items-center justify-center rounded-full bg-surface-2 text-muted">
                <IconBank className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{c.banco}</span>
                <span className="block truncate text-[11px] text-muted">
                  {c.erro
                    ? c.erro
                    : c.ultimaSync
                      ? `Sincronizado ${new Date(c.ultimaSync).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`
                      : 'Ainda não sincronizado'}
                </span>
              </span>
              <button
                type="button"
                onClick={() => sincronizar.mutate({ id: c.id })}
                disabled={sincronizar.isPending}
                aria-label={`Sincronizar ${c.banco}`}
                title="Sincronizar agora"
                className="rounded-full p-2 text-muted hover:bg-surface-2 hover:text-ink disabled:opacity-50"
              >
                <IconSync className={`size-4 ${rodando ? 'animate-spin' : ''}`} />
              </button>
            </li>
          )
        })}
      </ul>
      {sincronizar.data && (
        <p className="mt-1 px-1 text-xs text-muted">
          {sincronizar.data.importadas === 0
            ? 'Nada novo.'
            : `${sincronizar.data.importadas} lançamento(s) novo(s).`}
        </p>
      )}
    </>
  )
}
