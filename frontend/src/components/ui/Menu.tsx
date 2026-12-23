import { useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { IconCheck, IconChevronDown } from '../icons'
import { Dialog } from './Dialog'
import { inputClass } from './Field'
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
      <ListaNoPopover value={value} options={options} onChange={onChange} />
    </Popover>
  )
}

function ListaNoPopover<T extends string | number>(props: { value: T; options: OpcaoDoMenu<T>[]; onChange: (v: T) => void }) {
  const fechar = usePopoverClose()
  return <Lista {...props} onFechar={fechar} />
}

function Lista<T extends string | number>({
  value,
  options,
  onChange,
  onFechar,
}: {
  value: T | ''
  options: OpcaoDoMenu<T>[]
  onChange: (v: T) => void
  onFechar: () => void
}) {
  const fechar = onFechar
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

/**
 * Campo de escolha para formulários (no lugar do <select> nativo): rótulo em cima e
 * um botão com cara de campo. A lista abre numa janela própria (folha de baixo no
 * celular), que não fica cortada dentro de outros diálogos. Com `required`, um campo
 * escondido mantém a validação do navegador ("preencha este campo").
 */
export function MenuCampo<T extends string | number>({
  label,
  value,
  options,
  onChange,
  placeholder = 'Escolha…',
  required = false,
  hint,
  rotuloOculto = false,
  disabled = false,
  title,
  autoFocus,
  className = '',
}: {
  label: string
  value: T | ''
  options: OpcaoDoMenu<T>[]
  onChange: (v: T) => void
  placeholder?: string
  required?: boolean
  hint?: ReactNode
  /** Só para leitor de tela (ex.: categoria em cada linha de uma lista). */
  rotuloOculto?: boolean
  disabled?: boolean
  title?: string
  autoFocus?: boolean
  className?: string
}) {
  const [aberto, setAberto] = useState(false)
  const botao = useRef<HTMLButtonElement>(null)
  const id = useId()
  const atual = options.find((o) => o.value === value)
  return (
    <div className={`relative flex flex-col gap-1.5 ${className}`}>
      <span id={`${id}-rotulo`} className={rotuloOculto ? 'sr-only' : 'text-caption font-semibold text-text-muted'}>
        {label}
      </span>
      <button
        ref={botao}
        type="button"
        aria-haspopup="dialog"
        aria-labelledby={`${id}-rotulo ${id}-valor`}
        disabled={disabled}
        title={title}
        autoFocus={autoFocus}
        onClick={() => setAberto(true)}
        className={`${inputClass} flex w-full items-center gap-2 text-left`}
      >
        <span id={`${id}-valor`} className={`min-w-0 flex-1 truncate ${atual ? '' : 'text-text-subtle'}`}>
          {atual?.label ?? placeholder}
        </span>
        <IconChevronDown className="size-4 shrink-0 text-text-muted" />
      </button>
      {required && (
        <input
          tabIndex={-1}
          aria-hidden
          required
          value={value === '' ? '' : String(value)}
          onChange={() => {}}
          onInvalid={(e) => {
            // Falta a escolha: no lugar do balão do navegador (que ficaria por cima da
            // lista), a própria lista abre. O foco fica no botão, para onde volta ao fechar.
            e.preventDefault()
            // Só o primeiro campo que falta abre (dois vazios não abrem duas listas).
            if (e.currentTarget.form?.querySelector(':invalid') !== e.currentTarget) return
            botao.current?.focus()
            setAberto(true)
          }}
          className="pointer-events-none absolute bottom-0 left-4 h-px w-px opacity-0"
        />
      )}
      {hint && <span className="text-caption text-text-subtle">{hint}</span>}
      <Dialog open={aberto} title={label} onClose={() => setAberto(false)}>
        <Lista value={value} options={options} onChange={onChange} onFechar={() => setAberto(false)} />
      </Dialog>
    </div>
  )
}
