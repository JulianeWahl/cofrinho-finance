import { useState } from 'react'

import { useApiMutation, useCategoryTree } from '../api/hooks'
import type { Category, CategoryTreeNode, Tipo } from '../api/types'
import { ConfirmDialog, Dialog, DialogForm, EmojiPicker, Field, TextInput } from '../components/forms'
import { Button, Card, ErrorMessage, PageHeader, Segmented, Spinner } from '../components/ui'
import { href } from '../lib/router'
import { usePersistentState } from '../lib/usePersistentState'

/** O que o diálogo está fazendo: criar grupo, criar subcategoria ou editar uma categoria. */
type Edicao =
  | { modo: 'grupo'; tipo: Tipo }
  | { modo: 'sub'; grupo: CategoryTreeNode }
  | { modo: 'editar'; cat: Category | CategoryTreeNode; grupo: boolean }

export function CategoriesPage() {
  const [tipo, setTipo] = usePersistentState<Tipo>('cf.categorias.tipo', 'DESPESA')
  const tree = useCategoryTree()
  const [edicao, setEdicao] = useState<Edicao | null>(null)
  const [apagar, setApagar] = useState<Category | CategoryTreeNode | null>(null)
  const excluir = useApiMutation<{ id: number }>('DELETE', (b) => `/categories/${b.id}`)

  const grupos = (tree.data ?? []).filter((g) => g.tipo === tipo)

  return (
    <>
      <PageHeader
        title="Categorias"
        subtitle="Grupos, subcategorias e emojis. Um grupo soma tudo o que está dentro dele."
        actions={
          <Button variant="primary" onClick={() => setEdicao({ modo: 'grupo', tipo })}>
            + Novo grupo
          </Button>
        }
      />
      <Segmented<Tipo>
        label="Tipo"
        value={tipo}
        onChange={setTipo}
        options={[
          { value: 'DESPESA', label: '💸 Despesas' },
          { value: 'RECEITA', label: '💰 Receitas' },
        ]}
      />

      {tree.error ? (
        <ErrorMessage error={tree.error} />
      ) : tree.isPending ? (
        <Spinner />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {grupos.map((g) => (
            <Card
              key={g.id}
              title={
                <span className="flex items-center gap-2">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-surface-2 text-lg" aria-hidden>
                    {g.icone ?? '🏷️'}
                  </span>
                  {g.nome}
                </span>
              }
              action={
                <Button variant="ghost" className="h-8 px-2.5 text-xs" onClick={() => setEdicao({ modo: 'editar', cat: g, grupo: true })}>
                  Editar
                </Button>
              }
            >
              <ul className="flex flex-wrap gap-2">
                {g.subcategorias.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => setEdicao({ modo: 'editar', cat: s, grupo: false })}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs font-semibold hover:bg-surface-2"
                      title="Editar"
                    >
                      <span aria-hidden>{s.icone ?? '•'}</span>
                      {s.nome}
                    </button>
                  </li>
                ))}
                <li>
                  <button
                    type="button"
                    onClick={() => setEdicao({ modo: 'sub', grupo: g })}
                    className="inline-flex h-8 items-center rounded-full border border-dashed border-line px-3 text-xs font-semibold text-muted hover:border-brand hover:text-brand-strong"
                  >
                    + Subcategoria
                  </button>
                </li>
              </ul>
              <a href={href('/panorama/extrato', { cat: g.id, todo: 1 })} className="mt-4 inline-block text-xs font-semibold text-brand-strong hover:underline">
                Ver transações →
              </a>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={edicao !== null} title={titulo(edicao)} onClose={() => setEdicao(null)}>
        {edicao && <CategoryForm key={JSON.stringify(edicao)} edicao={edicao} onDone={() => setEdicao(null)} onDelete={(c) => {
          setEdicao(null)
          setApagar(c)
        }} />}
      </Dialog>

      <ConfirmDialog
        open={apagar !== null}
        title="Excluir categoria?"
        pending={excluir.isPending}
        error={excluir.error}
        onClose={() => {
          setApagar(null)
          excluir.reset()
        }}
        onConfirm={() => apagar && excluir.mutate({ id: apagar.id }, { onSuccess: () => setApagar(null) })}
      >
        {apagar && (
          <>
            <strong className="text-ink">
              {apagar.icone} {apagar.nome}
            </strong>{' '}
            só pode ser excluída se não tiver transações, assinaturas nem subcategorias. Se tiver, mova-as antes.
          </>
        )}
      </ConfirmDialog>
    </>
  )
}

function titulo(e: Edicao | null): string {
  if (!e) return ''
  if (e.modo === 'grupo') return e.tipo === 'DESPESA' ? 'Novo grupo de despesas' : 'Novo grupo de receitas'
  if (e.modo === 'sub') return `Nova subcategoria em ${e.grupo.nome}`
  return e.grupo ? 'Editar grupo' : 'Editar subcategoria'
}

function CategoryForm({
  edicao,
  onDone,
  onDelete,
}: {
  edicao: Edicao
  onDone: () => void
  onDelete: (c: Category | CategoryTreeNode) => void
}) {
  const atual = edicao.modo === 'editar' ? edicao.cat : null
  const [nome, setNome] = useState(atual?.nome ?? '')
  const [icone, setIcone] = useState(atual?.icone ?? '')
  const criar = useApiMutation<object>('POST', () => '/categories')
  const editar = useApiMutation<{ id: number; nome: string; icone: string }>('PATCH', (b) => `/categories/${b.id}`)
  const m = atual ? editar : criar

  return (
    <DialogForm
      submitLabel={atual ? 'Salvar' : 'Criar'}
      pending={m.isPending}
      error={m.error}
      onCancel={onDone}
      onSubmit={() => {
        const n = nome.trim()
        const i = icone.trim()
        if (atual) editar.mutate({ id: atual.id, nome: n, icone: i }, { onSuccess: onDone })
        else if (edicao.modo === 'grupo') criar.mutate({ nome: n, tipo: edicao.tipo, icone: i || null }, { onSuccess: onDone })
        else if (edicao.modo === 'sub')
          criar.mutate({ nome: n, tipo: edicao.grupo.tipo, parentId: edicao.grupo.id, icone: i || null }, { onSuccess: onDone })
      }}
    >
      <Field label="Nome">
        <TextInput required autoFocus maxLength={60} value={nome} onChange={(e) => setNome(e.target.value)} />
      </Field>
      <Field label="Emoji">
        <EmojiPicker value={icone} onChange={setIcone} />
      </Field>
      {atual && (
        <button type="button" onClick={() => onDelete(atual)} className="text-xs font-semibold text-negative hover:underline">
          Excluir esta categoria
        </button>
      )}
    </DialogForm>
  )
}
