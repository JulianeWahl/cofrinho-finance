import { useEffect, useRef } from 'react'
import type { FormEvent, InputHTMLAttributes, ReactNode } from 'react'

import type { Account, CategoryTreeNode, Tipo } from '../api/types'
import { Button, ErrorMessage, inputClass } from './ui'

/** Janela modal (elemento <dialog> nativo: foco preso, Esc fecha). */
export function Dialog({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-card border border-line bg-surface p-0 text-ink shadow-card backdrop:bg-black/40 backdrop:backdrop-blur-sm"
    >
      {open && (
        <div className="p-5 sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <h2 className="text-lg font-extrabold tracking-tight">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Fechar" className="rounded-lg px-2 text-xl leading-none text-muted hover:bg-surface-2">
              ×
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  )
}

/** Formulário de diálogo: campos + erro + botões Cancelar/Salvar. */
export function DialogForm({
  onSubmit,
  onCancel,
  submitLabel,
  pending,
  error,
  children,
}: {
  onSubmit: () => void
  onCancel: () => void
  submitLabel: string
  pending: boolean
  error: unknown
  children: ReactNode
}) {
  return (
    <form
      className="space-y-4"
      onSubmit={(e: FormEvent) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      {children}
      {error ? <ErrorMessage error={error} /> : null}
      <div className="flex justify-end gap-2 pt-1">
        <Button onClick={onCancel}>Cancelar</Button>
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? 'Salvando…' : submitLabel}
        </Button>
      </div>
    </form>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-xs font-semibold text-muted">
      {label}
      {children}
      {hint && <span className="font-normal">{hint}</span>}
    </label>
  )
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputClass} h-10 w-full ${props.className ?? ''}`} />
}

export function AccountSelect({
  accounts,
  value,
  onChange,
  label = 'Conta',
}: {
  accounts: Account[]
  value: number | ''
  onChange: (id: number) => void
  label?: string
}) {
  return (
    <Field label={label}>
      <select required value={value} onChange={(e) => onChange(Number(e.target.value))} className={`${inputClass} h-10`}>
        <option value="" disabled>
          Escolha…
        </option>
        {accounts.map((a) => (
          <option key={a.id} value={a.id}>
            {a.tipo === 'CARTAO' ? '💳 ' : ''}
            {a.nome} · {a.moeda}
          </option>
        ))}
      </select>
    </Field>
  )
}

/** Categoria obrigatória, em grupos (o próprio grupo também pode ser escolhido). */
export function CategoryPicker({
  tree,
  tipo,
  value,
  onChange,
}: {
  tree: CategoryTreeNode[]
  tipo: Tipo
  value: number | ''
  onChange: (id: number) => void
}) {
  const label = (icone: string | null, nome: string) => (icone ? `${icone} ${nome}` : nome)
  return (
    <Field label="Categoria">
      <select required value={value} onChange={(e) => onChange(Number(e.target.value))} className={`${inputClass} h-10`}>
        <option value="" disabled>
          Escolha…
        </option>
        {tree
          .filter((g) => g.tipo === tipo)
          .map((g) =>
            g.subcategorias.length === 0 ? (
              <option key={g.id} value={g.id}>
                {label(g.icone, g.nome)}
              </option>
            ) : (
              <optgroup key={g.id} label={label(g.icone, g.nome)}>
                <option value={g.id}>{label(g.icone, g.nome)} (geral)</option>
                {g.subcategorias.map((s) => (
                  <option key={s.id} value={s.id}>
                    {label(s.icone, s.nome)}
                  </option>
                ))}
              </optgroup>
            ),
          )}
      </select>
    </Field>
  )
}

const EMOJIS = [
  '🛒', '🍽️', '🍴', '☕', '🍕', '🍺', '🏠', '🔑', '💡', '📶', '🚗', '⛽', '🚌', '✈️', '🏥', '💊',
  '🏋️', '📚', '🎓', '🎬', '🎮', '🎵', '📺', '🛍️', '👕', '💄', '🐶', '🐱', '👶', '🎁', '💼', '💻',
  '📈', '💰', '🏦', '🧾', '🔧', '🧹', '🌱', '📦',
]

/** Grade de emojis comuns + campo livre para qualquer outro. */
export function EmojiPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-8 gap-1" role="radiogroup" aria-label="Ícone">
        {EMOJIS.map((e) => (
          <button
            key={e}
            type="button"
            role="radio"
            aria-checked={value === e}
            aria-label={e}
            onClick={() => onChange(e)}
            className={`flex aspect-square items-center justify-center rounded-lg text-lg hover:bg-surface-2 ${
              value === e ? 'bg-brand-soft ring-2 ring-brand' : ''
            }`}
          >
            {e}
          </button>
        ))}
      </div>
      <TextInput value={value} onChange={(e) => onChange(e.target.value)} maxLength={16} placeholder="ou cole outro emoji" />
    </div>
  )
}

/** Confirmação de ação destrutiva. */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel = 'Excluir',
  pending,
  error,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  children: ReactNode
  confirmLabel?: string
  pending: boolean
  error: unknown
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Dialog open={open} title={title} onClose={onClose}>
      <div className="space-y-4">
        <div className="text-sm text-muted">{children}</div>
        {error ? <ErrorMessage error={error} /> : null}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancelar</Button>
          <Button
            onClick={onConfirm}
            disabled={pending}
            className="border-0! bg-negative-soft! text-negative! hover:opacity-80"
          >
            {pending ? 'Aguarde…' : confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
