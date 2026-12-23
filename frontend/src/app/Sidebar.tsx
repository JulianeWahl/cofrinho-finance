import { useMe } from '../api/hooks'
import { useAuth } from '../auth/AuthContext'
import { Avatar } from '../components/Avatar'
import { ThemeSwitch } from '../components/ThemeSwitch'
import { IconAlert, IconLogout, IconPanel, IconSettings, IconShield } from '../components/icons'
import { CatMark, Logo } from '../components/Logo'
import { Badge, Tooltip } from '../components/ui'
import { href } from '../lib/router'
import type { Route } from '../lib/router'
import { useSyncStatus } from '../lib/sync'
import { SECTIONS, sectionOf } from './nav'

export const MENU_ID = 'menu-lateral'

const navItem =
  'flex h-11 items-center gap-3 rounded-control px-3 text-body font-semibold transition-colors duration-fast pointer-fine:h-10'

/** Menu lateral (computador): aberto com nomes ou recolhido numa faixa de ícones. */
export function Sidebar({ route, fechado, onToggle }: { route: Route | null; fechado: boolean; onToggle: () => void }) {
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
        {fechado ? (
          // recolhido, o gatinho é o jeito mais óbvio de abrir o menu de novo
          <Tooltip label={dica}>
            <button
              type="button"
              onClick={onToggle}
              aria-label="Abrir menu"
              aria-expanded={false}
              aria-controls={MENU_ID}
              className="flex size-11 items-center justify-center rounded-control transition-colors duration-fast hover:bg-fill"
            >
              <CatMark className="size-9" />
            </button>
          </Tooltip>
        ) : (
          <a href={href('/panorama')} aria-label="Cofrinho: ir para o Panorama" className="rounded-control">
            <Logo />
          </a>
        )}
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
        <ItemAdmin route={route} fechado={fechado} />
      </nav>

      <SidebarFooter route={route} fechado={fechado} />
    </aside>
  )
}

/** "Admin" só aparece para quem administra o cofrinho. */
function ItemAdmin({ route, fechado }: { route: Route | null; fechado: boolean }) {
  const me = useMe(true)
  if (!me.data?.admin) return null
  const ativo = route === '/admin'
  return (
    <Tooltip disabled={!fechado} label="Admin">
      <a
        href={href('/admin')}
        aria-current={ativo ? 'page' : undefined}
        aria-label={fechado ? 'Admin' : undefined}
        className={`${navItem} mt-3 w-full border-t border-border pt-3 ${fechado ? 'justify-center px-0' : ''} ${
          ativo ? 'text-text' : 'text-text-muted hover:text-text'
        }`}
      >
        <IconShield className={`size-5 shrink-0 ${ativo ? 'text-brand-text' : ''}`} />
        {!fechado && <span className="flex-1 truncate">Admin</span>}
      </a>
    </Tooltip>
  )
}

function SidebarFooter({ route, fechado }: { route: Route | null; fechado: boolean }) {
  const me = useMe(true)
  const { logout } = useAuth()
  const nome = me.data?.nome

  return (
    <div className="mt-auto flex flex-col gap-3">
      <ReconnectNotice fechado={fechado} />
      {!fechado && (
        <div className="flex items-center justify-between px-3">
          <span className="text-caption font-semibold text-text-muted">Tema</span>
          <ThemeSwitch />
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
          <Avatar nome={nome} avatar={me.data?.avatar} />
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


/**
 * Conexão com banco só aparece aqui quando pede ação (entrar de novo no banco).
 * Sincronizado ou sem banco não ocupa espaço: o detalhe fica em Configurações.
 */
function ReconnectNotice({ fechado }: { fechado: boolean }) {
  const s = useSyncStatus()
  if (s.state !== 'error') return null
  const destino = href('/config', { secao: 'importar' })
  if (fechado) {
    return (
      <Tooltip label={s.label}>
        <a
          href={destino}
          aria-label={s.label}
          className="mx-auto flex size-11 items-center justify-center rounded-control text-negative transition-colors duration-fast hover:bg-fill pointer-fine:size-9"
        >
          <IconAlert className="size-5" />
        </a>
      </Tooltip>
    )
  }
  return (
    <a
      href={destino}
      title={s.detail}
      className="flex items-start gap-2 rounded-control bg-negative-soft px-3 py-2.5 text-caption font-semibold text-negative transition-colors duration-fast hover:bg-fill"
    >
      <IconAlert className="mt-px size-4 shrink-0" />
      <span className="min-w-0">{s.label}</span>
    </a>
  )
}
