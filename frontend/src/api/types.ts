// Tipos espelhando os DTOs do backend.

export type Moeda = 'BRL' | 'EUR'
export type DisplayCurrency = 'BRL' | 'EUR' | 'USD'
export type Tipo = 'DESPESA' | 'RECEITA'

export interface Owner {
  id: number
  nome: string
  email: string
}

export interface LoginResponse {
  token: string
  tokenType: 'Bearer'
  expiresAt: string
  owner: Owner
}

export type TipoConta = 'CORRENTE' | 'POUPANCA' | 'CARTEIRA' | 'CARTAO'

export interface Account {
  id: number
  nome: string
  moeda: Moeda
  tipo: TipoConta
  instituicao: string | null
  saldoInicial: number
  saldoAtual: number
  limite: number | null
  limiteDisponivel: number | null
  diaFechamento: number | null
  diaVencimento: number | null
}

export interface Category {
  id: number
  nome: string
  tipo: Tipo
  parentId: number | null
  icone: string | null
}

/** Escopo das análises: uma conta, ou todas as contas de uma moeda. */
export interface ScopeParams {
  accountId?: number
  moeda?: Moeda
}

export interface Transaction {
  id: number
  accountId: number
  accountNome: string
  moeda: Moeda
  categoryId: number
  categoryNome: string
  tipo: Tipo
  valor: number
  descricao: string | null
  data: string // AAAA-MM-DD
  criadoEm: string
}

export interface Page<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface Summary {
  moeda: Moeda | null
  from: string
  to: string
  saldoAnterior: number
  totalEntradas: number
  totalSaidas: number
  resultado: number
  saldo: number
}

export interface CategoryShare {
  categoryId: number
  nome: string
  total: number
  percentual: number
}

export interface ByCategory {
  moeda: Moeda | null
  from: string
  to: string
  tipo: Tipo
  total: number
  categorias: CategoryShare[]
}

export interface DailyPoint {
  data: string
  entradas: number
  saidas: number
  saldo: number
}

export interface DailyBalance {
  moeda: Moeda | null
  from: string
  to: string
  dias: DailyPoint[]
}

export interface MonthlyPoint {
  mes: string // AAAA-MM
  entradas: number
  saidas: number
  resultado: number
}

export interface Monthly {
  moeda: Moeda | null
  from: string
  to: string
  meses: MonthlyPoint[]
}
