import { useState } from 'react'

import { useTransactions } from '../api/hooks'
import type { Category, DisplayCurrency, Tipo } from '../api/types'
import { useRates } from '../lib/fx'
import { convert, currentMonthRange, formatDate, formatMoney } from '../lib/money'
import { buttonClass, Card, Empty, ErrorMessage, inputClass, Select, Spinner } from './ui'

const PAGE_SIZE = 20

export function TransactionsTable({
  enabled,
  accountId,
  categories,
  currency,
}: {
  enabled: boolean
  accountId?: number
  categories: Category[]
  currency: DisplayCurrency
}) {
  const month = currentMonthRange()
  const [from, setFrom] = useState(month.from)
  const [to, setTo] = useState(month.to)
  const [tipo, setTipo] = useState<Tipo | ''>('')
  const [categoryId, setCategoryId] = useState<number | ''>('')
  const [page, setPage] = useState(0)
  const { data: rates } = useRates()

  const { data, isPending, isFetching, error } = useTransactions({
    accountId,
    categoryId: categoryId === '' ? undefined : categoryId,
    tipo: tipo === '' ? undefined : tipo,
    from: from || undefined,
    to: to || undefined,
    page,
    size: PAGE_SIZE,
  }, enabled)

  const visibleCategories = categories.filter((c) => tipo === '' || c.tipo === tipo)
  // qualquer mudança de filtro volta para a primeira página
  const withReset =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v)
      setPage(0)
    }

  function format(valor: number, moeda: DisplayCurrency) {
    const v = convert(valor, moeda, currency, rates)
    return v === null ? formatMoney(valor, moeda) : formatMoney(v, currency)
  }

  return (
    <Card title="Transações" subtitle={data ? `${data.totalElements} lançamento(s)` : undefined}>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          De
          <input type="date" value={from} max={to || undefined} onChange={(e) => withReset(setFrom)(e.target.value)} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          Até
          <input type="date" value={to} min={from || undefined} onChange={(e) => withReset(setTo)(e.target.value)} className={inputClass} />
        </label>
        <Select
          label="Tipo"
          value={tipo}
          onChange={(e) => {
            const t = e.target.value as Tipo | ''
            withReset(setTipo)(t)
            // categoria incompatível com o novo tipo é descartada
            if (t && categoryId !== '' && categories.find((c) => c.id === categoryId)?.tipo !== t) setCategoryId('')
          }}
        >
          <option value="">Todos</option>
          <option value="DESPESA">Despesas</option>
          <option value="RECEITA">Receitas</option>
        </Select>
        <Select
          label="Categoria"
          value={String(categoryId)}
          onChange={(e) => withReset(setCategoryId)(e.target.value === '' ? '' : Number(e.target.value))}
          className="min-w-40"
        >
          <option value="">Todas</option>
          {visibleCategories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
              {tipo === '' ? ` (${c.tipo === 'DESPESA' ? 'despesa' : 'receita'})` : ''}
            </option>
          ))}
        </Select>
        <button
          type="button"
          className={buttonClass}
          onClick={() => {
            setFrom(month.from)
            setTo(month.to)
            setTipo('')
            setCategoryId('')
            setPage(0)
          }}
        >
          Limpar filtros
        </button>
      </div>

      {error ? (
        <ErrorMessage error={error} />
      ) : isPending ? (
        <Spinner />
      ) : !data || data.content.length === 0 ? (
        <Empty>Nenhuma transação encontrada com esses filtros.</Empty>
      ) : (
        <>
          <div className={`-mx-4 overflow-x-auto sm:mx-0 ${isFetching ? 'opacity-60' : ''}`}>
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-left text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                  <th className="px-4 py-2 font-medium sm:px-2">Data</th>
                  <th className="px-2 py-2 font-medium">Descrição</th>
                  <th className="px-2 py-2 font-medium">Categoria</th>
                  <th className="px-2 py-2 font-medium">Conta</th>
                  <th className="px-4 py-2 text-right font-medium sm:px-2">Valor</th>
                </tr>
              </thead>
              <tbody>
                {data.content.map((t) => (
                  <tr key={t.id} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60">
                    <td className="px-4 py-2 whitespace-nowrap tabular-nums sm:px-2">{formatDate(t.data)}</td>
                    <td className="max-w-64 truncate px-2 py-2" title={t.descricao ?? undefined}>
                      {t.descricao ?? <span className="text-zinc-400">—</span>}
                    </td>
                    <td className="px-2 py-2">{t.categoryNome}</td>
                    <td className="px-2 py-2 text-zinc-500 dark:text-zinc-400">{t.accountNome}</td>
                    <td
                      className={`px-4 py-2 text-right font-medium whitespace-nowrap tabular-nums sm:px-2 ${
                        t.tipo === 'RECEITA' ? 'text-green-700 dark:text-green-400' : ''
                      }`}
                    >
                      {t.tipo === 'RECEITA' ? '+ ' : '− '}
                      {format(t.valor, t.moeda)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {data.totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-zinc-500 dark:text-zinc-400">
                Página {data.page + 1} de {data.totalPages}
              </span>
              <div className="flex gap-2">
                <button type="button" className={buttonClass} disabled={page === 0} onClick={() => setPage(page - 1)}>
                  Anterior
                </button>
                <button
                  type="button"
                  className={buttonClass}
                  disabled={page + 1 >= data.totalPages}
                  onClick={() => setPage(page + 1)}
                >
                  Próxima
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </Card>
  )
}
