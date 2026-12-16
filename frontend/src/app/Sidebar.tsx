import { useMe } from '../api/hooks'
import type { Moeda } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { ThemeToggle } from '../components/fancy/ThemeToggle'
import {
  IconAlert,
  IconCheck,
  IconEye,
  IconEyeOff,
  IconInfo,
  IconLogout,
  IconPanel,
  IconSettings,
  IconSync,
} from '../components/icons'
import { CatMark, Logo } from '../components/Logo'
import { Badge, Money, Tooltip } from '../components/ui'
import { useValuesHidden } from '../lib/privacy'
import { href } from '../lib/router'
import type { Route } from '../lib/router'
import { useSyncStatus } from '../lib/sync'
import type { SyncState } from '../lib/sync'
import { SECTIONS, sectionOf } from './nav'
import { useScope } from './scope'

export const MENU_ID = 'menu-lateral'

const navItem =
  'flex h-11 items-center gap-3 rounded-control px-3 text-body font-semibold transition-colors duration-fast pointer-fine:h-10'

/** Menu lateral (computador): aberto com nomes ou recolhido numa faixa de ícones. */
export function Sidebar({ route, fechado, onToggle }: { route: Route; fechado: boolean; onToggle: () => void }) {
  const atual = sectionOf(route)
  const dica = `${fechado ? 'Abrir' : 'Recolher'} menu (Ctrl+B)`

  return (
    <aside
      // aberto, corta o texto durante a animação; recolhido, deixa as dicas saírem para o lado
      className={`sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-surface px-3 py-4 transition-width lg:flex ${
        fechado ? 'w-rail' : 'w-sidebar overflow-x-clip'
      }`}
    >
      <div className={`flex items-center ${fechado ? 'flex-col gap-3' : 'justify-between pl-2'}`}>
        <a href={href('/panorama')} aria-label="cofrinho: ir para o Panorama" className="rounded-control">
          {fechado ? <CatMark className="size-9" /> : <Logo />}
        </a>
        <Tooltip label={dica} side={fechado ? 'right' : 'top'}>
          <button
            type="button"
            onClick={onToggle}
            aria-label="Menu lateral"
            aria-expanded={!fechado}
            aria-controls={MENU_ID}
            aria-keyshortcuts="Control+B"
            className="flex size-11 items-center justify-center rounded-control text-text-muted transition-colors duration-fast hover:bg-fill hover:text-text pointer-fine:size-9"
          >
            <IconPanel className={`size-5 transition-transform duration-base ${fechado ? 'rotate-180' : ''}`} />
          </button>
        </Tooltip>
      </div>

      <nav id={MENU_ID} aria-label="Seções" className="mt-6 flex flex-col gap-1">
        {SECTIONS.map((s) => {
          const ativo = atual?.id === s.id
          return (
            <Tooltip key={s.id} disabled={!fechado} label={s.soon ? `${s.label} · em breve` : s.label}>
              <a
                href={href(s.route)}
                aria-current={ativo ? 'page' : undefined}
                aria-label={fechado ? (s.soon ? `${s.label} (em breve)` : s.label) : undefined}
                className={`${navItem} w-full ${fechado ? 'justify-center px-0' : ''} ${
                  ativo ? 'bg-fill text-text' : 'text-text-muted hover:bg-fill hover:text-text'
                }`}
              >
                <s.icon className={`size-5 shrink-0 ${ativo ? 'text-brand-text' : ''}`} />
                {!fechado && (
                  <>
                    <span className="flex-1 truncate">{s.label}</span>
                    {s.soon && <Badge>em breve</Badge>}
                  </>
                )}
              </a>
            </Tooltip>
          )
        })}
      </nav>

      <SidebarFooter route={route} fechado={fechado} />
    </aside>
  )
}

function SidebarFooter({ route, fechado }: { route: Route; fechado: boolean }) {
  const me = useMe(true)
  const { logout } = useAuth()
  const nome = me.data?.nome

  return (
    <div className="mt-auto flex flex-col gap-3">
      {!fechado && <Patrimonio />}
      <SyncLine fechado={fechado} />
      <HideValuesButton fechado={fechado} />
      {!fechado && (
        <div className="flex items-center justify-between px-3">
          <span className="text-caption font-semibold text-text-muted">Tema</span>
          <ThemeToggle />
        </div>
      )}

      <div
        className={`flex items-center gap-2 border-t border-border pt-3 ${fechado ? 'flex-col' : ''}`}
      >
        <a
          href={href('/config', { secao: 'perfil' })}
          className={`flex min-w-0 items-center gap-2.5 rounded-control p-1 transition-colors duration-fast hover:bg-fill ${fechado ? '' : 'flex-1'}`}
          aria-label={fechado ? 'Perfil' : undefined}
        >
          <Avatar nome={nome} />
          {!fechado && (
            <span className="min-w-0">
              <span className="block truncate text-body font-semibold">{nome ?? '…'}</span>
              <span className="block truncate text-caption text-text-muted">{me.data?.email}</span>
            </span>
          )}
        </a>
        <Tooltip label="Configurações" side={fechado ? 'right' : 'top'}>
          <a
            href={href('/config')}
            aria-label="Configurações"
            aria-current={route === '/config' ? 'page' : undefined}
            className={`flex size-11 items-center justify-center rounded-control transition-colors duration-fast hover:bg-fill hover:text-text pointer-fine:size-9 ${
              route === '/config' ? 'bg-fill text-brand-text' : 'text-text-muted'
            }`}
          >
            <IconSettings className="size-5" />
          </a>
        </Tooltip>
        <Tooltip label="Sair" side={fechado ? 'right' : 'top'}>
          <button
            type="button"
            onClick={logout}
            aria-label="Sair"
            className="flex size-11 items-center justify-center rounded-control text-text-muted transition-colors duration-fast hover:bg-fill hover:text-text pointer-fine:size-9"
          >
            <IconLogout className="size-5" />
          </button>
        </Tooltip>
      </div>
    </div>
  )
}

export function Avatar({ nome, className = 'size-9 text-body' }: { nome?: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-full bg-brand-soft font-bold text-brand-text ${className}`}
    >
      {(nome ?? '?').slice(0, 1).toUpperCase()}
    </span>
  )
}

/** Soma do saldo das contas por moeda (sem cartões, que são dívida). */
// eslint-disable-next-line react-refresh/only-export-components
export function totalsByCurrency(accounts: { moeda: Moeda; tipo: string; saldoAtual: number }[]): [Moeda, number][] {
  const m = new Map<Moeda, number>()
  for (const a of accounts) if (a.tipo !== 'CARTAO') m.set(a.moeda, (m.get(a.moeda) ?? 0) + a.saldoAtual)
  return [...m.entries()].sort(([a], [b]) => (a === 'BRL' ? -1 : b === 'BRL' ? 1 : a.localeCompare(b)))
}

function Patrimonio() {
  const { accounts } = useScope()
  const totais = totalsByCurrency(accounts)
  if (totais.length === 0) return null
  return (
    <div className="rounded-card bg-fill px-3 py-2.5">
      <p className="text-caption font-semibold text-text-muted">Patrimônio</p>
      <ul className="mt-0.5">
        {totais.map(([moeda, total]) => (
          <li key={moeda}>
            <Money value={total} currency={moeda} className="text-title" />
          </li>
        ))}
      </ul>
      <p className="mt-1 text-caption text-text-subtle">Soma das contas, sem cartões</p>
    </div>
  )
}

const SYNC_ICON: Record<SyncState, typeof IconCheck> = {
  none: IconInfo,
  ok: IconCheck,
  syncing: IconSync,
  error: IconAlert,
}
const SYNC_COR: Record<SyncState, string> = {
  none: 'text-text-subtle',
  ok: 'text-positive',
  syncing: 'text-info',
  error: 'text-negative',
}

/** Situação das conexões com bancos: ícone + texto (nunca só a cor). */
function SyncLine({ fechado }: { fechado: boolean }) {
  const s = useSyncStatus()
  const Icone = SYNC_ICON[s.state]
  const icone = (
    <Icone className={`size-4 shrink-0 ${SYNC_COR[s.state]} ${s.state === 'syncing' ? 'animate-spin' : ''}`} />
  )
  if (fechado) {
    return (
      <Tooltip label={s.label}>
        <span role="status" className="flex h-9 w-full items-center justify-center">
          {icone}
          <span className="sr-only">{s.label}</span>
        </span>
      </Tooltip>
    )
  }
  return (
    <p role="status" className="flex items-start gap-2 px-3 text-caption text-text-muted" title={s.detail}>
      <span className="mt-px">{icone}</span>
      <span className="min-w-0">
        <span className="block">{s.label}</span>
        {s.detail && <span className="block truncate text-text-subtle">{s.detail}</span>}
      </span>
    </p>
  )
}

/** "Esconder valores": troca todo dinheiro do app por "R$ ••••". */
export function HideValuesButton({ fechado = false, compact = false }: { fechado?: boolean; compact?: boolean }) {
  const [ocultos, setOcultos] = useValuesHidden()
  const Icone = ocultos ? IconEyeOff : IconEye
  if (fechado || compact) {
    return (
      <Tooltip label={ocultos ? 'Mostrar valores' : 'Esconder valores'} side={compact ? 'top' : 'right'}>
        <button
          type="button"
          aria-pressed={ocultos}
          aria-label="Esconder valores"
          onClick={() => setOcultos(!ocultos)}
          className={`flex size-11 items-center justify-center rounded-control transition-colors duration-fast hover:bg-fill hover:text-text pointer-fine:size-9 ${
            fechado ? 'mx-auto' : ''
          } ${ocultos ? 'bg-fill text-brand-text' : 'text-text-muted'}`}
        >
          <Icone className="size-5" />
        </button>
      </Tooltip>
    )
  }
  return (
    <button
      type="button"
      aria-pressed={ocultos}
      onClick={() => setOcultos(!ocultos)}
      className={`${navItem} ${ocultos ? 'bg-fill text-text' : 'text-text-muted hover:bg-fill hover:text-text'}`}
    >
      <Icone className={`size-5 shrink-0 ${ocultos ? 'text-brand-text' : ''}`} />
      <span className="flex-1 truncate text-left">Esconder valores</span>
    </button>
  )
}
