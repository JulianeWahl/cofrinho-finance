import { useRef } from 'react'
import type { KeyboardEvent } from 'react'

import type { Account, CategoryTreeNode, Tipo } from '../api/types'
import { moverNaGrade } from '../lib/grade'
import { Field, inputClass, TextInput } from './ui'

/*
 * Campos do domínio do cofrinho (conta, categoria, emoji). Os genéricos (Dialog,
 * Field, TextInput, ConfirmDialog…) moram em ./ui e são reexportados aqui para os
 * imports antigos continuarem funcionando.
 */
export { ConfirmDialog, Dialog, DialogForm, Field, TextInput } from './ui'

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
      <select required value={value} onChange={(e) => onChange(Number(e.target.value))} className={`${inputClass} w-full pr-8`}>
        <option value="" disabled>
          Escolha…
        </option>
        {accounts.map((a) => (
          <option key={a.id} value={a.id}>
            {a.nome} · {a.tipo === 'CARTAO' ? 'cartão · ' : ''}
            {a.moeda}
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
      <select required value={value} onChange={(e) => onChange(Number(e.target.value))} className={`${inputClass} w-full pr-8`}>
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

/**
 * Grade de emojis comuns + campo livre para qualquer outro. É um grupo de opções:
 * só o escolhido entra no Tab e as setas andam pela grade (8 por linha).
 */
export function EmojiPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const grade = useRef<HTMLDivElement>(null)
  const atual = EMOJIS.indexOf(value)
  const foco = atual >= 0 ? atual : 0
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const destino = moverNaGrade(foco, e.key, EMOJIS.length, 8)
    if (destino === null) return
    e.preventDefault()
    onChange(EMOJIS[destino])
    grade.current?.querySelectorAll<HTMLButtonElement>('[role=radio]')[destino]?.focus()
  }
  return (
    <div className="space-y-2">
      <div ref={grade} className="grid grid-cols-8 gap-1" role="radiogroup" aria-label="Ícone" onKeyDown={onKeyDown}>
        {EMOJIS.map((e, i) => (
          <button
            key={e}
            type="button"
            role="radio"
            aria-checked={value === e}
            aria-label={e}
            tabIndex={i === foco ? 0 : -1}
            onClick={() => onChange(e)}
            className={`flex aspect-square min-h-11 items-center justify-center rounded-field text-title transition-colors duration-fast hover:bg-fill pointer-fine:min-h-9 ${
              value === e ? 'bg-brand-soft ring-2 ring-brand' : ''
            }`}
          >
            {e}
          </button>
        ))}
      </div>
      <TextInput
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={16}
        placeholder="ou cole outro emoji"
        aria-label="Outro emoji"
      />
    </div>
  )
}
