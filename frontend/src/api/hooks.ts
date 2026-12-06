import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from './client'
import type {
  Account,
  Category,
  CategoryComparison,
  CategoryTreeNode,
  Heatmap,
  Insights,
  Monthly,
  Nivel,
  Owner,
  Page,
  ScopeParams,
  SpendingPace,
  Summary,
  Tipo,
  Transaction,
  TransactionTotals,
} from './types'

export function useMe(enabled: boolean) {
  return useQuery({ queryKey: ['me'], queryFn: () => api<Owner>('/auth/me'), enabled, retry: false })
}

export function useAccounts() {
  return useQuery({ queryKey: ['accounts'], queryFn: () => api<Account[]>('/accounts') })
}

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: () => api<Category[]>('/categories'),
    staleTime: 5 * 60_000,
  })
}

export function useCategoryTree() {
  return useQuery({
    queryKey: ['categories', 'tree'],
    queryFn: () => api<CategoryTreeNode[]>('/categories/tree'),
    staleTime: 5 * 60_000,
  })
}

// ------------------------------------------------------------------ análises
// Escopo: { accountId } para uma conta ou { moeda } para todas as contas daquela moeda.

export function useSummary(scope: ScopeParams, from: string, to: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['summary', scope, from, to],
    queryFn: () => api<Summary>('/analytics/summary', { params: { ...scope, from, to } }),
    placeholderData: keepPreviousData,
  })
}

export function useMonthly(scope: ScopeParams, to: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['monthly', scope, to],
    queryFn: () => api<Monthly>('/analytics/monthly', { params: { ...scope, to } }),
    placeholderData: keepPreviousData,
  })
}

export function useSpendingPace(scope: ScopeParams, mes: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['spending-pace', scope, mes],
    queryFn: () => api<SpendingPace>('/analytics/spending-pace', { params: { ...scope, mes } }),
    placeholderData: keepPreviousData,
  })
}

export function useHeatmap(scope: ScopeParams, from: string, to: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['heatmap', scope, from, to],
    queryFn: () => api<Heatmap>('/analytics/heatmap', { params: { ...scope, from, to } }),
    placeholderData: keepPreviousData,
  })
}

export function useCategoryComparison(
  scope: ScopeParams,
  mes: string,
  nivel: Nivel,
  enabled = true,
  tipo: Tipo = 'DESPESA',
) {
  return useQuery({
    enabled,
    queryKey: ['category-comparison', scope, mes, nivel, tipo],
    queryFn: () =>
      api<CategoryComparison>('/analytics/category-comparison', { params: { ...scope, mes, nivel, tipo, limit: 50 } }),
    placeholderData: keepPreviousData,
  })
}

export function useInsights(scope: ScopeParams, mes: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['insights', scope, mes],
    queryFn: () => api<Insights>('/insights', { params: { ...scope, mes } }),
    placeholderData: keepPreviousData,
  })
}

// --------------------------------------------------------------- transações

export interface TransactionFilters extends ScopeParams {
  categoryId?: number
  tipo?: Tipo
  from?: string
  to?: string
  q?: string
  ocultas?: boolean
}

const PAGE_SIZE = 50

/** Lista paginada que cresce com "carregar mais". */
export function useTransactionsInfinite(f: TransactionFilters, enabled = true) {
  return useInfiniteQuery({
    enabled,
    queryKey: ['transactions', 'infinite', f],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      api<Page<Transaction>>('/transactions', { params: { ...f, ocultas: f.ocultas ? 'true' : undefined, page: pageParam, size: PAGE_SIZE } }),
    getNextPageParam: (last) => (last.page + 1 < last.totalPages ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
  })
}

export function useTransactionTotals(f: TransactionFilters, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['transactions', 'totals', f],
    queryFn: () => api<TransactionTotals>('/transactions/totals', { params: { ...f, ocultas: f.ocultas ? 'true' : undefined } }),
    placeholderData: keepPreviousData,
  })
}

/** Ocultar/mostrar uma transação: mexe em listas, totais e relatórios. */
export function useSetOculta() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, oculta }: { id: number; oculta: boolean }) =>
      api<Transaction>(`/transactions/${id}/oculta`, { method: 'PATCH', body: { oculta } }),
    onSuccess: () => {
      for (const key of ['transactions', 'summary', 'monthly', 'spending-pace', 'heatmap', 'category-comparison', 'insights']) {
        qc.invalidateQueries({ queryKey: [key] })
      }
    },
  })
}
