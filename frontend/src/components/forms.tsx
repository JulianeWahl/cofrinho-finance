import { useRef } from 'react'
import { CategoryTile } from './CategoryTile'
import { CHAVES, CORES_TILE, ICONES, type CorTile, type IconeChave } from './categoryIcons'
import type { KeyboardEvent } from 'react'

import type { Account, CategoryTreeNode, Tipo } from '../api/types'
import { moverNaGrade } from '../lib/grade'
import { Field, inputClass } from './ui'

/*
 * Campos do domínio do cofrinho (conta, categoria, ícone). Os genéricos (Dialog,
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
                {g.nome}
              </option>
            ) : (
              <optgroup key={g.id} label={g.nome}>
                <option value={g.id}>{g.nome} (geral)</option>
                {g.subcategorias.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nome}
                  </option>
                ))}
              </optgroup>
            ),
          )}
      </select>
    </Field>
  )
}

/** Grade de opções em que só o escolhido entra no Tab e as setas andam (e escolhem). */
function useGrade(total: number, colunas: number, atual: number, escolher: (i: number) => void) {
  const grade = useRef<HTMLDivElement>(null)
  const foco = atual >= 0 ? atual : 0
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const destino = moverNaGrade(foco, e.key, total, colunas)
    if (destino === null) return
    e.preventDefault()
    escolher(destino)
    grade.current?.querySelectorAll<HTMLButtonElement>('[role=radio]')[destino]?.focus()
  }
  return { grade, foco, onKeyDown }
}

const opcaoClass = (marcada: boolean) =>
  `flex aspect-square min-h-11 items-center justify-center rounded-field transition-colors duration-fast pointer-fine:min-h-9 ${
    marcada ? 'bg-brand-soft ring-2 ring-brand' : 'hover:bg-fill'
  }`

/**
 * Ícones das categorias numa grade (8 por linha), cada um no tile com a cor escolhida.
 * É um grupo de opções: o nome de cada ícone é lido pelo leitor de tela.
 */
export function IconPicker({ value, cor, onChange }: { value: string; cor: string | null; onChange: (v: IconeChave) => void }) {
  const { grade, foco, onKeyDown } = useGrade(CHAVES.length, 8, CHAVES.indexOf(value as IconeChave), (i) => onChange(CHAVES[i]))
  return (
    <div ref={grade} className="grid grid-cols-8 gap-1" role="radiogroup" aria-label="Ícone" onKeyDown={onKeyDown}>
      {CHAVES.map((k, i) => (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={value === k}
          aria-label={ICONES[k].rotulo}
          title={ICONES[k].rotulo}
          tabIndex={i === foco ? 0 : -1}
          onClick={() => onChange(k)}
          className={opcaoClass(value === k)}
        >
          <CategoryTile icone={k} cor={cor} size="sm" ilustrada />
        </button>
      ))}
    </div>
  )
}

/** Cor do tile: as 8 cores, cada uma mostrando o ícone escolhido. */
export function TileColorPicker({ icone, value, onChange }: { icone: string; value: CorTile; onChange: (c: CorTile) => void }) {
  const { grade, foco, onKeyDown } = useGrade(
    CORES_TILE.length,
    CORES_TILE.length,
    CORES_TILE.findIndex((c) => c.cor === value),
    (i) => onChange(CORES_TILE[i].cor),
  )
  return (
    <div ref={grade} className="grid grid-cols-8 gap-1" role="radiogroup" aria-label="Cor" onKeyDown={onKeyDown}>
      {CORES_TILE.map((c, i) => (
        <button
          key={c.cor}
          type="button"
          role="radio"
          aria-checked={value === c.cor}
          aria-label={c.rotulo}
          title={c.rotulo}
          tabIndex={i === foco ? 0 : -1}
          onClick={() => onChange(c.cor)}
          className={opcaoClass(value === c.cor)}
        >
          <CategoryTile icone={icone} cor={c.cor} size="sm" />
        </button>
      ))}
    </div>
  )
}
