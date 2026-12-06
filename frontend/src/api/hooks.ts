import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { api } from './client'
import type {
  Account,
  ByCategory,
  Category,
  DailyBalance,
  Monthly,
  Owner,
  Page,
  ScopeParams,
  Summary,
  Tipo,
  Transaction,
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

/** Escopo: { accountId } para uma conta ou { moeda } para todas as contas daquela moeda. */
export function useSummary(scope: ScopeParams, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['summary', scope],
    queryFn: () => api<Summary>('/analytics/summary', { params: { ...scope } }),
  })
}

export function useByCategory(scope: ScopeParams, enabled = true, tipo: Tipo = 'DESPESA') {
  return useQuery({
    enabled,
    queryKey: ['by-category', scope, tipo],
    queryFn: () => api<ByCategory>('/analytics/by-category', { params: { ...scope, tipo } }),
  })
}

export function useDailyBalance(scope: ScopeParams, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['daily-balance', scope],
    queryFn: () => api<DailyBalance>('/analytics/daily-balance', { params: { ...scope } }),
  })
}

export function useMonthly(scope: ScopeParams, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['monthly', scope],
    queryFn: () => api<Monthly>('/analytics/monthly', { params: { ...scope } }),
  })
}

export interface TransactionFilters {
  accountId?: number
  categoryId?: number
  tipo?: Tipo
  from?: string
  to?: string
  page: number
  size: number
}

export function useTransactions(f: TransactionFilters, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['transactions', f],
    queryFn: () => api<Page<Transaction>>('/transactions', { params: { ...f } }),
    placeholderData: keepPreviousData, // mantém a tabela visível ao trocar de página/filtro
  })
}
