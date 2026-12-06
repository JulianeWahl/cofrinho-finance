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

export type Origem = 'MANUAL' | 'TELEGRAM' | 'OFX' | 'PLUGGY'

export interface Transaction {
  id: number
  accountId: number
  accountNome: string
  moeda: Moeda
  categoryId: number | null
  categoryNome: string | null
  categoryIcone: string | null
  tipo: Tipo
  valor: number
  descricao: string | null
  data: string // AAAA-MM-DD
  criadoEm: string
  oculta: boolean
  transferId: string | null
  installmentPlanId: number | null
  parcelaNumero: number | null
  totalParcelas: number | null
  origem: Origem
}

export interface TransactionTotals {
  porMoeda: { moeda: Moeda; quantidade: number; receitas: number; despesas: number; resultado: number }[]
}

export interface CategoryTreeNode {
  id: number
  nome: string
  tipo: Tipo
  icone: string | null
  subcategorias: Category[]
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

// ------------------------------------------------------------ análises novas

export type Nivel = 'CATEGORIA' | 'GRUPO'

export interface PacePoint {
  dia: number
  atual: number | null
  anterior: number | null
}

export interface SpendingPace {
  moeda: Moeda
  mes: string
  diaReferencia: number
  totalAtual: number
  totalAnteriorAteDia: number
  totalAnterior: number
  diferenca: number
  variacaoPercentual: number | null
  dias: PacePoint[]
}

export interface DayAmount {
  data: string
  total: number
  quantidade: number
}

export interface WeekdayPoint {
  diaSemana: number // 1 = segunda … 7 = domingo
  nome: string
  total: number
  quantidade: number
  percentual: number
}

export interface Heatmap {
  moeda: Moeda
  from: string
  to: string
  total: number
  mediaDiaria: number
  maiorGasto: DayAmount | null
  diasDaSemana: WeekdayPoint[]
  dias: DayAmount[]
}

export interface CategoryDelta {
  categoryId: number
  nome: string
  icone: string | null
  atual: number
  anterior: number
  diferenca: number
  variacaoPercentual: number | null
}

export interface CategoryComparison {
  moeda: Moeda
  mes: string
  tipo: Tipo
  nivel: Nivel
  total: number
  totalAnterior: number
  categorias: CategoryDelta[]
}

export type Tom = 'POSITIVO' | 'ALERTA' | 'NEUTRO' | 'DICA'

export interface Insight {
  codigo: string
  tom: Tom
  emoji: string
  titulo: string
  mensagem: string
  prioridade: number
}

export interface Insights {
  moeda: Moeda
  mes: string
  destaque: Insight
  insights: Insight[]
}
