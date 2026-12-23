import type { ReactNode } from 'react'

/**
 * Dica visual ao lado de um controle (passar o mouse ou focar pelo teclado).
 * É só visual: o nome acessível tem de estar no próprio controle (aria-label).
 */
export function Tooltip({
  label,
  side = 'right',
  align = 'center',
  disabled = false,
  children,
}: {
  label: ReactNode
  side?: 'right' | 'top' | 'bottom'
  /** em cima/embaixo: 'start' e 'end' prendem o balão na borda do alvo (para não sair da tela nas pontas) */
  align?: 'center' | 'start' | 'end'
  disabled?: boolean
  children: ReactNode
}) {
  if (disabled) return <>{children}</>
  const eixoX = align === 'start' ? 'left-0' : align === 'end' ? 'right-0' : 'left-1/2 -translate-x-1/2'
  const pos =
    side === 'right'
      ? 'left-full top-1/2 ml-3 -translate-y-1/2'
      : side === 'bottom'
        ? `top-full mt-2 ${eixoX}`
        : `bottom-full mb-2 ${eixoX}`
  return (
    <span className="group/tip relative flex">
      {children}
      <span
        aria-hidden
        className={`pointer-events-none absolute z-50 whitespace-nowrap rounded-field bg-text px-2.5 py-1.5 text-caption font-semibold text-text-inverse opacity-0 shadow-overlay transition-opacity duration-fast group-hover/tip:opacity-100 group-has-focus-visible/tip:opacity-100 ${pos}`}
      >
        {label}
      </span>
    </span>
  )
}
