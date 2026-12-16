import { useId, useRef } from 'react'
import type { InputHTMLAttributes, KeyboardEvent, ReactNode, SelectHTMLAttributes } from 'react'

import { IconAlert } from '../icons'

/**
 * Aparência de campo: 44px no toque, borda com contraste ≥ 3:1 (border-strong)
 * e anel de foco global (:focus-visible). Exportada para selects e inputs soltos.
 */
export const inputClass =
  'h-11 rounded-field border border-border-strong bg-surface px-3 text-body text-text transition-colors duration-fast placeholder:text-text-subtle hover:border-text-muted focus:border-focus disabled:cursor-not-allowed disabled:opacity-60 pointer-fine:h-10'

/** Rótulo + controle + dica ou erro, ligados entre si para leitor de tela. */
export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string
  hint?: ReactNode
  error?: ReactNode
  children: ReactNode
}) {
  return (
    <label className="flex flex-col gap-1.5 text-caption font-semibold text-text-muted">
      {label}
      {children}
      {error ? (
        <span className="flex items-center gap-1 font-medium text-negative">
          <IconAlert className="size-3.5 shrink-0" />
          {error}
        </span>
      ) : (
        hint && <span className="font-normal text-text-subtle">{hint}</span>
      )}
    </label>
  )
}

export function TextInput({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputClass} w-full ${className}`} />
}

/** Select com rótulo em cima. */
export function Select({
  label,
  children,
  className = '',
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return (
    <label className={`flex flex-col gap-1.5 text-caption font-semibold text-text-muted ${className}`}>
      {label}
      <select {...props} className={`${inputClass} pr-8`}>
        {children}
      </select>
    </label>
  )
}

/**
 * Botões lado a lado em que só um fica ativo (ex.: Despesas | Receitas).
 * Teclado: Tab entra no grupo, setas trocam a opção (padrão de radiogroup).
 */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: ReactNode; title?: string }[]
  onChange: (v: T) => void
  label: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const id = useId()

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = options.findIndex((o) => o.value === value)
    const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    const destino = e.key === 'Home' ? 0 : e.key === 'End' ? options.length - 1 : delta ? (i + delta + options.length) % options.length : -1
    if (destino < 0) return
    e.preventDefault()
    onChange(options[destino].value)
    ref.current?.querySelector<HTMLButtonElement>(`[data-seg="${id}-${destino}"]`)?.focus()
  }

  return (
    // rola de lado se não couber, sem barra e sem rolagem vertical: a área de toque de 44px
    // (hit-44) passava da altura da cápsula e o Windows desenhava as setinhas ▲▼
    <div
      ref={ref}
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="inline-flex max-w-full gap-0.5 overflow-x-auto overflow-y-hidden rounded-full bg-fill p-1 scrollbar-none"
    >
      {options.map((o, i) => {
        const ativo = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={ativo}
            tabIndex={ativo ? 0 : -1}
            data-seg={`${id}-${i}`}
            title={o.title}
            onClick={() => onChange(o.value)}
            className={`hit-44 inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-caption font-semibold transition-colors duration-fast pointer-fine:h-8 ${
              ativo ? 'bg-surface text-text shadow-raised' : 'text-text-muted hover:text-text'
            }`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
