import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useToastSeHouver } from '../components/ui/Toast'
import { api } from './client'
import type {
  BotInfo,
  Account,
  CardInfo,
  Category,
  CategoryComparison,
  CategoryTreeNode,
  AdminCadastro,
  Convite,
  LinhaRegistro,
  PainelAdmin,
  PeriodoAdmin,
  UsuarioAdmin,
  EvolucaoPatrimonio,
  Heatmap,
  Insights,
  InstallmentList,
  Investimento,
  InvoiceDetail,
  InvoiceSummary,
  Monthly,
  MovimentoPote,
  Nivel,
  OpenFinanceStatus,
  Owner,
  Page,
  PatrimonioResumo,
  Pote,
  PreviaImportacao,
  RendimentoPatrimonio,
  ScopeParams,
  Sincronizacao,
  SpendingPace,
  SubscriptionList,
  Summary,
  Tipo,
  Transaction,
  TransactionTotals,
} from './types'

export function useMe(enabled: boolean) {
  return useQuery({ queryKey: ['me'], queryFn: () => api<Owner>('/auth/me'), enabled, retry: false })
}

/** Troca o gatinho do avatar: aparece na hora (otimista) e volta se o servidor recusar. */
export function useTrocarAvatar() {
  const qc = useQueryClient()
  const toast = useToastSeHouver()
  return useMutation({
    mutationFn: (avatar: number) => api<Owner>('/auth/me/avatar', { method: 'PUT', body: { avatar } }),
    onMutate: (avatar) => {
      const antes = qc.getQueryData<Owner>(['me'])
      qc.setQueryData<Owner>(['me'], (o) => (o ? { ...o, avatar } : o))
      return { antes }
    },
    onError: (_e, _a, ctx) => qc.setQueryData(['me'], ctx?.antes),
    onSuccess: (o) => {
      qc.setQueryData(['me'], o)
      toast?.({ title: 'Salvo', tone: 'success' })
    },
  })
}

export function useAccounts() {
  return useQuery({ queryKey: ['accounts'], queryFn: () => api<Account[]>('/accounts') })
}

/** O gatinho de cada conta pelo id (cartões e lançamentos só trazem o id da conta). */
export function useGatinhoDaConta(): (accountId: number) => number | undefined {
  const contas = useAccounts().data
  return (id) => (Array.isArray(contas) ? contas.find((a) => a.id === id)?.gatinho : undefined)
}

/** Troca o gatinho da conta: aparece na hora (otimista) e volta se o servidor recusar. */
export function useTrocarGatinhoConta(accountId: number) {
  const qc = useQueryClient()
  const toast = useToastSeHouver()
  return useMutation({
    mutationFn: (gatinho: number) => api<Account>(`/accounts/${accountId}/gatinho`, { method: 'PUT', body: { gatinho } }),
    onMutate: (gatinho) => {
      const antes = qc.getQueryData<Account[]>(['accounts'])
      qc.setQueryData<Account[]>(['accounts'], (l) => l?.map((a) => (a.id === accountId ? { ...a, gatinho } : a)))
      return { antes }
    },
    onError: (_e, _g, ctx) => qc.setQueryData(['accounts'], ctx?.antes),
    onSuccess: (conta) => {
      qc.setQueryData<Account[]>(['accounts'], (l) => l?.map((a) => (a.id === conta.id ? { ...a, gatinho: conta.gatinho } : a)))
      toast?.({ title: 'Salvo', tone: 'success' })
    },
  })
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

// ------------------------------------------------------------------ cartões

export function useCards() {
  return useQuery({ queryKey: ['cards'], queryFn: () => api<CardInfo[]>('/cards') })
}

export function useInvoiceHistory(cardId: number | undefined, futuras = 3) {
  return useQuery({
    enabled: cardId !== undefined,
    queryKey: ['cards', cardId, 'invoices', futuras],
    queryFn: () => api<InvoiceSummary[]>(`/cards/${cardId}/invoices`, { params: { meses: 12, futuras } }),
    placeholderData: keepPreviousData,
  })
}

export function useInvoice(cardId: number | undefined, mes: string | undefined) {
  return useQuery({
    enabled: cardId !== undefined,
    queryKey: ['cards', cardId, 'invoice', mes],
    queryFn: () => api<InvoiceDetail>(`/cards/${cardId}/invoice`, { params: { mes } }),
    placeholderData: keepPreviousData,
  })
}

// ----------------------------------------------------------- parcelamentos

export function useInstallments() {
  return useQuery({ queryKey: ['installments'], queryFn: () => api<InstallmentList>('/installments') })
}

// ------------------------------------------------------------- assinaturas

export function useSubscriptions() {
  return useQuery({ queryKey: ['subscriptions'], queryFn: () => api<SubscriptionList>('/subscriptions') })
}

// ------------------------------------------------------------------ escrita

/**
 * Mutação genérica: qualquer escrita (cartão, parcela, assinatura, categoria,
 * transferência) mexe em saldos, relatórios e insights, então tudo é recarregado.
 */
/**
 * Grava no backend e, ao dar certo, recarrega tudo o que está na tela (invalida as queries).
 * Com `salvo`, mostra o aviso "Salvo" (com a descrição dada) quando a gravação termina.
 */
export function useApiMutation<TBody, TResult = unknown>(
  method: string,
  path: (body: TBody) => string,
  opcoes: { salvo?: string | ((r: TResult, body: TBody) => string) } = {},
) {
  const qc = useQueryClient()
  const toast = useToastSeHouver()
  return useMutation({
    mutationFn: (body: TBody) =>
      api<TResult>(path(body), { method, body: method === 'DELETE' ? undefined : stripRouting(body) }),
    onSuccess: async (r, body) => {
      await qc.invalidateQueries()
      const { salvo } = opcoes
      if (salvo !== undefined && toast) {
        toast({ title: 'Salvo', description: typeof salvo === 'function' ? salvo(r, body) : salvo || undefined, tone: 'success' })
      }
    },
  })
}

/** Remove campos usados só para montar a URL (ex.: id) antes de mandar o corpo. */
function stripRouting<T>(body: T): unknown {
  if (body && typeof body === 'object' && 'id' in (body as object)) {
    const { id: _id, ...rest } = body as Record<string, unknown>
    void _id
    return rest
  }
  return body
}

// ------------------------------------------------------------- importação

/** Com `esperandoVinculo`, confere a cada 3 s se o chat já foi ligado pelo /vincular. */
export function useBotInfo(esperandoVinculo = false) {
  return useQuery({
    queryKey: ['bot-info'],
    queryFn: () => api<BotInfo>('/bot'),
    staleTime: esperandoVinculo ? 0 : Infinity,
    refetchInterval: esperandoVinculo ? 3000 : false,
  })
}

/** Convites de cadastro (só admin). */
export function useConvites(enabled: boolean) {
  return useQuery({ queryKey: ['convites'], queryFn: () => api<Convite[]>('/admin/convites'), enabled })
}

// ------------------------------------------------------------------- admin

export function useAdminMetricas(periodo: PeriodoAdmin) {
  return useQuery({
    queryKey: ['admin', 'metricas', periodo],
    queryFn: () => api<PainelAdmin>('/admin/metricas', { params: { periodo } }),
    placeholderData: keepPreviousData,
  })
}

export function useAdminUsuarios() {
  return useQuery({ queryKey: ['admin', 'usuarios'], queryFn: () => api<UsuarioAdmin[]>('/admin/usuarios') })
}

export function useAdminRegistro() {
  return useQuery({ queryKey: ['admin', 'registro'], queryFn: () => api<LinhaRegistro[]>('/admin/registro') })
}

export function useAdminCadastro() {
  return useQuery({ queryKey: ['admin', 'cadastro'], queryFn: () => api<AdminCadastro>('/admin/cadastro') })
}

// ------------------------------------------------------------- patrimônio

export function usePatrimonio() {
  return useQuery({ queryKey: ['patrimonio'], queryFn: () => api<PatrimonioResumo>('/patrimonio') })
}

export function useEvolucaoPatrimonio() {
  return useQuery({ queryKey: ['patrimonio', 'evolucao'], queryFn: () => api<EvolucaoPatrimonio>('/patrimonio/evolucao') })
}

export function useRendimento() {
  return useQuery({ queryKey: ['patrimonio', 'rendimento'], queryFn: () => api<RendimentoPatrimonio>('/patrimonio/rendimento') })
}

export function useInvestimentos() {
  return useQuery({ queryKey: ['investimentos'], queryFn: () => api<Investimento[]>('/investimentos') })
}

// ------------------------------------------------------------------- potes

export function usePotes() {
  return useQuery({ queryKey: ['potes'], queryFn: () => api<Pote[]>('/potes') })
}

export function useMovimentosDoPote(id: number, enabled: boolean) {
  return useQuery({ queryKey: ['potes', id, 'movimentos'], queryFn: () => api<MovimentoPote[]>(`/potes/${id}/movimentos`), enabled })
}

export function useOpenFinance() {
  return useQuery({ queryKey: ['open-finance'], queryFn: () => api<OpenFinanceStatus>('/open-finance') })
}

/**
 * A conexão automática com bancos (Pluggy) está ligada neste servidor? Só com as chaves no .env
 * (a instalação local da dona). No site público fica desligada: undefined enquanto confere, false se falhar.
 */
export function useBancoAtivo(): boolean | undefined {
  const of = useOpenFinance()
  if (of.isError) return false
  return of.data === undefined ? undefined : of.data.configurado
}

/** Chave das sincronizações: o rodapé do menu sabe que tem uma rodando (useIsMutating). */
export const SYNC_KEY = ['sync'] as const

/** Sincroniza uma conexão agora (busca os lançamentos novos no banco). */
export function useSyncConnection() {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: SYNC_KEY,
    mutationFn: ({ id }: { id: number }) =>
      api<Sincronizacao>(`/open-finance/conexoes/${id}/sincronizar`, { method: 'POST' }),
    onSettled: () => qc.invalidateQueries(),
  })
}

/** Envia o .ofx e recebe a prévia (nada é gravado). */
export function useOfxPreview() {
  return useMutation({
    /** accountId null: a conta sai do arquivo (moeda do CURDEF), uma igual que já existe ou uma nova */
    mutationFn: ({ accountId, arquivo }: { accountId: number | null; arquivo: File }) => {
      const form = new FormData()
      form.append('arquivo', arquivo)
      return api<PreviaImportacao>('/imports/ofx/preview', {
        method: 'POST',
        body: form,
        params: accountId === null ? undefined : { accountId },
      })
    },
  })
}
