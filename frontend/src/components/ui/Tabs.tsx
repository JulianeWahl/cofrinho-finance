import { useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'

export interface TabItem {
  id: string
  label: string
  href: string
}

/**
 * Abas que são endereços (cada uma tem URL própria, o botão voltar funciona), com
 * cara de controle segmentado: uma cápsula e a aba ativa preenchida, com o
 * "botão" deslizando entre as abas (sem animação com prefers-reduced-motion).
 *
 * Teclado: setas, Home e End movem o foco; Enter abre a aba (ativação manual,
 * para não carregar uma tela a cada seta). Se não couber, rola na horizontal
 * sem barra visível e mantém a aba ativa à vista.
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
  const trilho = useRef<HTMLDivElement>(null)
  const [pilula, setPilula] = useState<{ x: number; w: number } | null>(null)
  const ativo = items.findIndex((t) => t.id === active)

  // posição do "botão" preenchido: mede a aba ativa (e de novo quando o tamanho muda)
  useLayoutEffect(() => {
    const medir = () => {
      const el = refs.current[ativo]
      if (el) setPilula({ x: el.offsetLeft, w: el.offsetWidth })
    }
    medir()
    const el = refs.current[ativo]
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    const ro = new ResizeObserver(medir)
    if (trilho.current) ro.observe(trilho.current)
    return () => ro.disconnect()
  }, [ativo])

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
    <div className="max-w-full overflow-x-auto overflow-y-hidden rounded-full border border-border bg-surface p-1 scrollbar-none">
      <div ref={trilho} role="tablist" aria-label={label} onKeyDown={onKeyDown} className="relative flex w-max gap-0.5">
        {pilula && (
          <span
            aria-hidden
            className="absolute inset-y-0 left-0 rounded-full bg-text shadow-raised transition-all duration-base"
            // posição e largura medidas da aba ativa: valores dinâmicos de verdade
            style={{ width: pilula.w, transform: `translateX(${pilula.x}px)` }}
          />
        )}
        {items.map((t, i) => {
          const sel = i === ativo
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
              className={`relative flex h-11 shrink-0 items-center rounded-full px-4 text-body font-semibold whitespace-nowrap transition-colors duration-base pointer-fine:h-9 ${
                sel ? 'text-text-inverse' : 'text-text-muted hover:text-text'
              } ${sel && !pilula ? 'bg-text' : ''}`}
            >
              {t.label}
            </a>
          )
        })}
      </div>
    </div>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function tabId(panelId: string, id: string) {
  return `${panelId}-aba-${id}`
}

/** Área da aba ativa (ligada à aba pelo aria-labelledby). */
export function TabPanel({ panelId, active, children }: { panelId: string; active: string; children: ReactNode }) {
  return (
    <div role="tabpanel" id={panelId} aria-labelledby={tabId(panelId, active)} className="space-y-5 outline-none">
      {children}
    </div>
  )
}
