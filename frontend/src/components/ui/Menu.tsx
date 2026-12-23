import { useState } from 'react'

import { IconCheck, IconChevronDown } from '../icons'
import { Popover, usePopoverClose } from './Popover'

export interface OpcaoDoMenu<T extends string | number> {
  value: T
  label: string
  /** Título de grupo acima desta opção (ex.: "Despesas"). */
  grupo?: string
  /** Opção dentro de outra (subcategoria): fica recuada. */
  recuo?: boolean
}

/**
 * Menu de escolha do design system (no lugar do <select> nativo): botão com o nome
 * do filtro e o valor atual; abre uma lista no Popover (folha de baixo no celular).
 * Cada opção é um botão com aria-pressed; a escolhida leva o ✓.
 */
export function Menu<T extends string | number>({
  label,
  value,
  options,
  onChange,
  alinhar = 'esquerda',
}: {
  label: string
  value: T
  options: OpcaoDoMenu<T>[]
  onChange: (v: T) => void
  alinhar?: 'direita' | 'esquerda'
}) {
  const [aberto, setAberto] = useState(false)
  const atual = options.find((o) => o.value === value)
  return (
    <Popover
      open={aberto}
      onOpenChange={setAberto}
      title={label}
      alinhar={alinhar}
      trigger={(props) => (
        <button
          type="button"
          {...props}
          aria-label={`${label}: ${atual?.label ?? ''}`}
          className="flex h-11 max-w-full items-center gap-2 rounded-full border border-border bg-surface px-3.5 text-body transition-colors duration-fast hover:bg-fill pointer-fine:h-10"
        >
          <span className="text-text-muted">{label}</span>
          <span className="truncate font-semibold">{atual?.label}</span>
          <IconChevronDown className="size-4 shrink-0 text-text-muted" />
        </button>
      )}
    >
      <Lista value={value} options={options} onChange={onChange} />
    </Popover>
  )
}

function Lista<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T
  options: OpcaoDoMenu<T>[]
  onChange: (v: T) => void
}) {
  const fechar = usePopoverClose()
  return (
    <ul className="space-y-0.5 pb-1">
      {options.map((o) => {
        const marcada = o.value === value
        return (
          <li key={String(o.value)}>
            {o.grupo && <p className="px-2 pt-3 pb-1 text-caption font-semibold text-text-muted">{o.grupo}</p>}
            <button
              type="button"
              aria-pressed={marcada}
              onClick={() => {
                onChange(o.value)
                fechar()
              }}
              className={`flex min-h-11 w-full items-center gap-2 rounded-control px-2 text-left text-body transition-colors duration-fast hover:bg-fill pointer-fine:min-h-9 ${
                o.recuo ? 'pl-6' : ''
              } ${marcada ? 'font-semibold text-brand-text' : ''}`}
            >
              <span className="min-w-0 flex-1 truncate">{o.label}</span>
              {marcada && <IconCheck className="size-4 shrink-0" />}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
