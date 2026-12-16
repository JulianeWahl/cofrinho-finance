import { useRef } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'

export interface TabItem {
  id: string
  label: string
  href: string
}

/**
 * Abas que são endereços (cada uma tem URL própria, o botão voltar funciona).
 * Teclado: setas, Home e End movem o foco; Enter abre a aba (ativação manual,
 * para não carregar uma tela a cada seta).
 */
export function Tabs({
  items,
  active,
  label,
  panelId,
}: {
  items: TabItem[]
  active: string
  label: string
  panelId: string
}) {
  const refs = useRef<(HTMLAnchorElement | null)[]>([])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const atual = refs.current.findIndex((el) => el === document.activeElement)
    if (atual < 0) return
    const n = items.length
    const alvo =
      e.key === 'ArrowRight'
        ? (atual + 1) % n
        : e.key === 'ArrowLeft'
          ? (atual - 1 + n) % n
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : -1
    if (alvo < 0) return
    e.preventDefault()
    const el = refs.current[alvo]
    el?.focus()
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="-mx-4 flex gap-1 overflow-x-auto border-b border-border px-4 sm:mx-0 sm:px-0"
    >
      {items.map((t, i) => {
        const sel = t.id === active
        return (
          <a
            key={t.id}
            ref={(el) => {
              refs.current[i] = el
            }}
            id={tabId(panelId, t.id)}
            role="tab"
            href={t.href}
            aria-selected={sel}
            aria-controls={sel ? panelId : undefined}
            tabIndex={sel ? 0 : -1}
            className={`relative flex h-11 shrink-0 items-center rounded-t-field px-3 text-body font-semibold whitespace-nowrap transition-colors duration-fast pointer-fine:h-10 ${
              sel
                ? 'text-text after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:rounded-full after:bg-brand'
                : 'text-text-muted hover:bg-fill hover:text-text'
            }`}
          >
            {t.label}
          </a>
        )
      })}
    </div>
  )
}

export function tabId(panelId: string, id: string) {
  return `${panelId}-aba-${id}`
}

/** Área da aba ativa (ligada à aba pelo aria-labelledby). */
export function TabPanel({ panelId, active, children }: { panelId: string; active: string; children: ReactNode }) {
  return (
    <div role="tabpanel" id={panelId} aria-labelledby={tabId(panelId, active)} className="space-y-5 pt-5 outline-none">
      {children}
    </div>
  )
}
