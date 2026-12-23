import type { CategoryTreeNode, Tipo } from '../../api/types'
import { Menu } from '../ui'
import type { OpcaoDoMenu } from '../ui'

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
  const opcoes: OpcaoDoMenu<number>[] = [{ value: 0, label: 'Todas' }]
  for (const t of ['DESPESA', 'RECEITA'] as const) {
    if (tipo && t !== tipo) continue
    let primeira = true
    for (const g of tree.filter((x) => x.tipo === t)) {
      opcoes.push({
        value: g.id,
        label: g.subcategorias.length ? `${g.nome} (grupo todo)` : g.nome,
        grupo: primeira ? (t === 'DESPESA' ? 'Despesas' : 'Receitas') : undefined,
      })
      primeira = false
      for (const s of g.subcategorias) opcoes.push({ value: s.id, label: s.nome, recuo: true })
    }
  }
  return <Menu label="Categoria" value={value ?? 0} options={opcoes} onChange={(id) => onChange(id === 0 ? undefined : id)} />
}
