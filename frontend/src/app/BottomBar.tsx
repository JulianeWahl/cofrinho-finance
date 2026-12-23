import { href } from '../lib/router'
import type { Route } from '../lib/router'
import { SECTIONS, sectionOf } from './nav'

/** Barra inferior do celular: as quatro seções, com ícone e nome (alvos de 56px). */
export function BottomBar({ route }: { route: Route | null }) {
  const atual = sectionOf(route)
  return (
    <nav
      aria-label="Seções"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface pb-safe lg:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {SECTIONS.map((s) => {
          const ativo = atual?.id === s.id
          return (
            <li key={s.id}>
              <a
                href={href(s.route)}
                aria-current={ativo ? 'page' : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 pt-1.5 text-caption font-semibold transition-colors duration-fast ${
                  ativo ? 'text-text' : 'text-text-muted hover:text-text'
                }`}
              >
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-fast ${
                    ativo ? 'bg-brand-soft text-brand-text' : ''
                  }`}
                >
                  <s.icon className="size-5" />
                </span>
                {s.label}
                {s.soon && <span className="sr-only"> (em breve)</span>}
              </a>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
