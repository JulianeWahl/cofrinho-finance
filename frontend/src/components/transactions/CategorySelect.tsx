import type { CategoryTreeNode, Tipo } from '../../api/types'
import { Select } from '../ui'

/** Categorias em grupos: escolher o grupo filtra todas as subcategorias dele. */
export function CategorySelect({
  tree,
  tipo,
  value,
  onChange,
}: {
  tree: CategoryTreeNode[]
  tipo?: Tipo
  value?: number
  onChange: (id: number | undefined) => void
}) {
  const grupos = tree.filter((g) => !tipo || g.tipo === tipo)
  const label = (icone: string | null, nome: string) => (icone ? `${icone} ${nome}` : nome)
  return (
    <Select
      label="Categoria"
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
      className="min-w-48 flex-1 sm:flex-none"
    >
      <option value="">Todas as categorias</option>
      {(['DESPESA', 'RECEITA'] as const)
        .filter((t) => !tipo || t === tipo)
        .map((t) => (
          <optgroup key={t} label={t === 'DESPESA' ? 'Despesas' : 'Receitas'}>
            {grupos
              .filter((g) => g.tipo === t)
              .flatMap((g) => [
                <option key={g.id} value={g.id}>
                  {label(g.icone, g.nome)}
                  {g.subcategorias.length ? ' (grupo todo)' : ''}
                </option>,
                ...g.subcategorias.map((s) => (
                  <option key={s.id} value={s.id}>
                    {'    '}
                    {label(s.icone, s.nome)}
                  </option>
                )),
              ])}
          </optgroup>
        ))}
    </Select>
  )
}
