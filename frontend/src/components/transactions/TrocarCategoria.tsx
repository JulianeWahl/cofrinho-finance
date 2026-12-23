import { useMemo, useState } from 'react'

import { api } from '../../api/client'
import { useApiMutation, useCategoryTree } from '../../api/hooks'
import type { Transaction } from '../../api/types'
import { Button, Dialog, ErrorState, MenuCampo } from '../ui'

interface MesmaDescricao {
  quantidade: number
  categoria: string | null
}

/**
 * Troca a categoria de um lançamento. Depois de salvar, se houver outros com a mesma descrição
 * (sem o prefixo do banco, como "PIX ENVIADO") em outra categoria, oferece aplicar a eles também.
 * As próximas importações já aprendem com a troca.
 */
export function TrocarCategoria({ t, onClose }: { t: Transaction; onClose: () => void }) {
  const tree = useCategoryTree()
  const [categoria, setCategoria] = useState<number | null>(t.categoryId)
  const [parecidos, setParecidos] = useState<MesmaDescricao | null>(null)
  const salvar = useApiMutation<object, Transaction>('PUT', () => `/transactions/${t.id}`)
  const aplicar = useApiMutation<object, { atualizados: number }>('POST', () => `/transactions/${t.id}/aplicar-categoria`)

  const opcoes = useMemo(
    () =>
      (tree.data ?? [])
        .filter((g) => g.tipo === t.tipo)
        .flatMap((g) => [
          { value: g.id, label: g.subcategorias.length ? `${g.nome} (geral)` : g.nome },
          ...g.subcategorias.map((s) => ({ value: s.id, label: s.nome, recuo: true })),
        ]),
    [tree.data, t.tipo],
  )

  const n = parecidos?.quantidade ?? 0
  return (
    <Dialog open title="Trocar categoria" onClose={onClose}>
      {aplicar.data ? (
        <div className="space-y-4">
          <p className="text-body text-text-muted">
            Pronto. {aplicar.data.atualizados} {aplicar.data.atualizados === 1 ? 'lançamento antigo foi para' : 'lançamentos antigos foram para'}{' '}
            {parecidos?.categoria}. Os próximos extratos já chegam assim.
          </p>
          <div className="flex justify-end">
            <Button variant="primary" onClick={onClose}>
              Fechar
            </Button>
          </div>
        </div>
      ) : parecidos && n > 0 ? (
        <div className="space-y-4">
          <p className="text-body text-text-muted">
            Há mais {n} {n === 1 ? 'lançamento' : 'lançamentos'} com a mesma descrição em outra categoria. Quer mandar{' '}
            {n === 1 ? 'ele' : 'todos'} para <b className="text-text">{parecidos.categoria}</b> também?
          </p>
          {aplicar.error ? <ErrorState error={aplicar.error} /> : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button onClick={onClose}>Só este</Button>
            <Button variant="primary" loading={aplicar.isPending} onClick={() => aplicar.mutate({})}>
              Aplicar a {n === 1 ? 'ele' : `todos os ${n}`}
            </Button>
          </div>
        </div>
      ) : (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (categoria === null) return
            salvar.mutate(
              { accountId: t.accountId, categoryId: categoria, valor: t.valor, descricao: t.descricao, data: t.data, tipo: t.tipo },
              {
                onSuccess: async () => {
                  const r = await api<MesmaDescricao>(`/transactions/${t.id}/mesma-descricao`).catch(() => null)
                  if (r && r.quantidade > 0) setParecidos(r)
                  else onClose()
                },
              },
            )
          }}
        >
          <p className="truncate text-body font-semibold" title={t.descricao ?? undefined}>
            {t.descricao || 'Sem descrição'}
          </p>
          <MenuCampo<number>
            label="Categoria"
            placeholder="Categoria…"
            value={categoria ?? ''}
            onChange={setCategoria}
            options={opcoes}
          />
          {salvar.error ? <ErrorState error={salvar.error} /> : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" disabled={categoria === null || categoria === t.categoryId} loading={salvar.isPending}>
              Salvar
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  )
}
