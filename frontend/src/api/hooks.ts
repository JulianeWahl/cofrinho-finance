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

/** accountId undefined = todas as contas (só permitido se forem da mesma moeda). */
export function useSummary(accountId: number | undefined, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['summary', accountId],
    queryFn: () => api<Summary>('/analytics/summary', { params: { accountId } }),
  })
}

export function useByCategory(accountId: number | undefined, enabled = true, tipo: Tipo = 'DESPESA') {
  return useQuery({
    enabled,
    queryKey: ['by-category', accountId, tipo],
    queryFn: () => api<ByCategory>('/analytics/by-category', { params: { accountId, tipo } }),
  })
}

export function useDailyBalance(accountId: number | undefined, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['daily-balance', accountId],
    queryFn: () => api<DailyBalance>('/analytics/daily-balance', { params: { accountId } }),
  })
}

export function useMonthly(accountId: number | undefined, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['monthly', accountId],
    queryFn: () => api<Monthly>('/analytics/monthly', { params: { accountId } }),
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
