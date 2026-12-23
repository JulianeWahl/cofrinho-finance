// Tipos espelhando os DTOs do backend.

export type Moeda = 'BRL' | 'EUR' | 'USD'
/** Moeda para onde um valor é convertido na tela (só exibição). */
export type DisplayCurrency = Moeda

/** A cotação do app inteiro (GET /api/cotacoes): PTAX do Banco Central, ou o BCE como reserva. */
export interface Cotacoes {
  fonte: 'PTAX' | 'BCE'
  data: string
  /** reais por unidade de cada moeda (BRL = 1); moeda sem cotação fica de fora */
  reaisPor: Partial<Record<Moeda, number>>
}
export type Tipo = 'DESPESA' | 'RECEITA'

export interface Owner {
  id: number
  nome: string
  email: string
  /** administra o cofrinho (vê a área de Admin) */
  admin: boolean
  papel: Papel
  /** false: conta só do Google (cria uma senha pelo "Esqueci a senha") */
  temSenha: boolean
  /** ligada a uma conta Google */
  google: boolean
  /** já viu (ou pulou) o tour de boas-vindas */
  tourVisto: boolean
  /** o gatinho do avatar (1 a 10) */
  avatar: number
}

export type ModoCadastro = 'ABERTO' | 'CONVITE' | 'FECHADO'

export type Papel = 'USER' | 'ADMIN'

// ------------------------------------------------------------------ admin (só números e identificação)

export interface AdminCadastro {
  modo: ModoCadastro
  /** o CADASTRO do .env: vale enquanto ninguém escolhe no Admin */
  padrao: ModoCadastro
}

export type PeriodoAdmin = '7D' | '1M' | '3M' | '1A'

export interface PontoAdmin {
  /** o dia, ou a segunda-feira da semana */
  inicio: string
  cadastros: number
  cadastrosEmail: number
  cadastrosGoogle: number
  ativos: number
  logins: number
}

export interface PainelAdmin {
  periodo: PeriodoAdmin
  de: string
  ate: string
  numeros: { usuarios: number; novos7: number; ativosHoje: number; ativos7: number; ativos30: number }
  porDia: PontoAdmin[]
  porSemana: PontoAdmin[]
  funil: { chave: string; nome: string; pessoas: number }[]
  retencao: {
    semana: string
    cadastros: number
    elegiveis7: number
    voltaram7: number
    elegiveis30: number
    voltaram30: number
  }[]
  emails: { hoje: number; limite: number }
}

export type StatusUsuario = 'ATIVO' | 'PENDENTE' | 'DESATIVADO'

export interface UsuarioAdmin {
  id: number
  nome: string
  email: string
  avatar: number
  papel: Papel
  cadastroEm: string
  /** "2026-12-23"; null se nunca usou depois da etapa 22 */
  ultimoAcesso: string | null
  metodo: 'EMAIL' | 'GOOGLE'
  google: boolean
  status: StatusUsuario
}

export type AcaoAdmin =
  | 'CONVITE_CRIADO'
  | 'CONVITE_REVOGADO'
  | 'MODO_CADASTRO'
  | 'USUARIO_DESATIVADO'
  | 'USUARIO_REATIVADO'
  | 'CODIGO_REENVIADO'

export interface LinhaRegistro {
  id: number
  admin: string
  acao: AcaoAdmin
  alvo: string | null
  detalhe: string | null
  em: string
}

/** Resposta das rotas que mandam código por e-mail (igual exista o e-mail ou não). */
export interface Mensagem {
  mensagem: string
}

export type SituacaoConvite = 'PENDENTE' | 'USADO' | 'VENCIDO'

export interface Convite {
  id: number
  email: string | null
  situacao: SituacaoConvite
  criadoEm: string
  expiraEm: string
  usadoEm: string | null
  usadoPor: string | null
}

export interface ConviteCriado {
  id: number
  email: string | null
  link: string
  expiraEm: string
}

export interface VinculoBot {
  codigo: string
  expiraEm: string
  /** t.me/bot?start=codigo, ou null sem TELEGRAM_BOT_USERNAME */
  link: string | null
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
  /** um dos 10 gatinhos dos avatares (1 a 10): o ícone da conta em todo lugar */
  gatinho: number
}

export interface Category {
  id: number
  nome: string
  tipo: Tipo
  parentId: number | null
  /** chave do ícone (components/categoryIcons.tsx) */
  icone: string | null
  /** cor do tile; null usa a cor padrão do ícone */
  cor: string | null
}

/** Escopo das análises: uma conta, ou todas as contas de uma moeda. */
export interface ScopeParams {
  accountId?: number
  moeda?: Moeda
  /** converte tudo para esta moeda no servidor (pela cotação do app) antes de somar */
  exibir?: Moeda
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
  cor: string | null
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

// ------------------------------------------------------------------ cartões

export type StatusFatura = 'ABERTA' | 'FECHADA' | 'PASSADA'

export interface InvoiceSummary {
  mes: string // AAAA-MM do vencimento
  inicio: string
  fim: string
  fechamento: string
  vencimento: string
  total: number
  quantidade: number
  status: StatusFatura
  diasAteVencer: number
}

export interface InvoiceDetail {
  accountId: number
  nome: string
  moeda: Moeda
  fatura: InvoiceSummary
  transacoes: Transaction[]
}

export interface CardInfo {
  id: number
  nome: string
  instituicao: string | null
  moeda: Moeda
  limite: number
  usado: number
  disponivel: number
  percentualUsado: number
  diaFechamento: number
  diaVencimento: number
  saldoAtual: number
  faturaAtual: InvoiceSummary
  faturaFechada: InvoiceSummary | null
}

// ----------------------------------------------------------- parcelamentos

export type StatusParcelamento = 'ATIVO' | 'FINALIZADO'

export interface Installment {
  id: number
  descricao: string
  accountId: number
  accountNome: string
  instituicao: string | null
  moeda: Moeda
  categoryId: number | null
  categoryNome: string | null
  categoryIcone: string | null
  dataCompra: string
  valorTotal: number
  totalParcelas: number
  valorParcela: number
  parcelasPagas: number
  valorPago: number
  valorRestante: number
  proximaParcela: string | null
  ultimaParcela: string
  status: StatusParcelamento
}

export interface InstallmentSummary {
  moeda: Moeda
  emAndamento: number
  valorTotal: number
  valorPago: number
  valorRestante: number
  percentualPago: number
  ultimaParcela: string | null
  parcelasDoMes: number
}

export interface InstallmentList {
  resumos: InstallmentSummary[]
  itens: Installment[]
}

// ------------------------------------------------------------- assinaturas

export type Periodicidade = 'MENSAL' | 'ANUAL'

export interface Subscription {
  id: number
  descricao: string
  valor: number
  valorMensal: number
  moeda: Moeda
  accountId: number
  accountNome: string
  categoryId: number
  categoryNome: string
  categoryIcone: string | null
  periodicidade: Periodicidade
  proximaCobranca: string
  diasAteProxima: number
  pagamentos: number
  ultimoPagamento: string | null
  totalPago: number
  detectada: boolean
  ativo: boolean
  ignorada: boolean
}

export interface SubscriptionSummary {
  moeda: Moeda
  ativas: number
  gastoMensal: number
  projecaoAnual: number
  mediaPorServico: number
}

export interface SubscriptionList {
  resumos: SubscriptionSummary[]
  itens: Subscription[]
}

export interface DetectResult {
  criadas: Subscription[]
  vinculadas: number
  /** contas fixas (aluguel, condomínio…) que uma busca antiga tinha detectado: foram para "Não são assinaturas" */
  retiradas: string[]
}

// --------------------------------------------------------------- importação

export type StatusImportacao = 'NOVO' | 'JA_IMPORTADO' | 'PARECIDO'
export type MotivoCategoria = 'HISTORICO' | 'PALAVRA_CHAVE' | 'PADRAO'

export interface ItemPrevia {
  idExterno: string
  data: string
  valor: number
  tipo: Tipo
  descricao: string
  categoryId: number | null
  categoryNome: string | null
  categoryIcone: string | null
  motivo: MotivoCategoria
  status: StatusImportacao
  parecido: { id: number; descricao: string | null; data: string; origem: Origem } | null
  oculta: boolean
  /** texto inteiro do banco quando a descrição veio cortada em 140 (não é exibido; volta na confirmação) */
  descricaoOriginal: string | null
  /** por que é transferência ("Pagamento da fatura", "Aplicação ou resgate", "Entre suas contas") */
  transferencia: string | null
  /** o outro lado da transferência, já no Cofrinho em outra conta sua (os dois são ligados ao importar) */
  outroLado: { id: number; accountId: number; accountNome: string; data: string } | null
  /** parcela lida da descrição ("PARC 03/10"); prevista: o parcelamento já esperava esta parcela */
  parcela: { numero: number; total: number; base: string; dataCompra: string; prevista: boolean } | null
}

/** Conta que a importação cria sozinha, na moeda do arquivo (OFX sem conta escolhida). */
export interface NovaContaImportacao {
  nome: string
  moeda: Moeda
  saldoInicial: number
  instituicao: string | null
  /** a conta no banco (BANKID:ACCTID); a conta nova fica ligada a ela */
  chaveOfx: string | null
  /** CARTAO quando o arquivo é uma fatura: aí limite, fechamento e vencimento são pedidos na prévia */
  tipo: TipoConta | null
  limite: number | null
  /** sugeridos pelas datas da fatura */
  diaFechamento: number | null
  diaVencimento: number | null
}

export interface PreviaImportacao {
  /** null: a conta ainda não existe e vai ser criada ao confirmar ({@link novaConta}) */
  accountId: number | null
  accountNome: string
  novaConta: NovaContaImportacao | null
  moeda: Moeda
  cartao: boolean
  arquivo: {
    banco: string | null
    conta: string | null
    /** a conta no banco segundo o arquivo (BANKID:ACCTID) */
    chave: string | null
    moeda: string | null
    cartao: boolean
    inicio: string | null
    fim: string | null
    saldoBanco: number | null
    saldoEm: string | null
  } | null
  avisos: string[]
  saldoCofrinho: number | null
  resumo: { novos: number; jaImportados: number; parecidos: number; entradas: number; saidas: number }
  itens: ItemPrevia[]
}

export interface ResultadoImportacao {
  importadas: number
  jaExistiam: number
  assinaturasLigadas: number
  accountId: number | null
  accountNome: string | null
  moeda: Moeda | null
  cartao: boolean
  /** lançamentos ligados ao outro lado de uma transferência */
  transferencias: number
  parcelamentos: number
  saldoBanco: number | null
  saldoEm: string | null
  /** saldo do Cofrinho em saldoEm, depois de importar */
  saldoCofrinho: number | null
  /** possíveis assinaturas encontradas depois de importar */
  assinaturas: Subscription[]
}

export interface AjusteSaldo {
  /** valor lançado (positivo = entrou) */
  ajuste: number
  saldo: number
}

// ------------------------------------------------------------ open finance

export interface ContaBanco {
  id: number
  nome: string
  numero: string | null
  tipo: 'BANK' | 'CREDIT'
  moeda: string | null
  saldo: number | null
  accountId: number | null
  accountNome: string | null
}

export interface ConexaoBancaria {
  id: number
  itemId: string
  banco: string
  status: string
  erro: string | null
  ultimaSync: string | null
  contas: ContaBanco[]
}

export interface OpenFinanceStatus {
  configurado: boolean
  includeSandbox: boolean
  conexoes: ConexaoBancaria[]
}

export interface Sincronizacao {
  importadas: number
  contas: { nome: string; accountNome: string; importadas: number; parecidas: number; jaExistiam: number }[]
  avisos: string[]
}

// --------------------------------------------------------------------- bot

/** Usuário do bot do Telegram (vem do TELEGRAM_BOT_USERNAME); null quando não configurado. */
export interface BotInfo {
  usuario: string | null
  link: string | null
  /** o chat do Telegram desta conta já está ligado */
  vinculado: boolean
}

// ------------------------------------------------------------- patrimônio

export type TipoInvestimento =
  | 'RENDA_FIXA'
  | 'TESOURO'
  | 'FUNDO'
  | 'ACOES'
  | 'PREVIDENCIA'
  | 'CRIPTO'
  | 'CONTA_REMUNERADA'
  | 'OUTRO'

export interface Investimento {
  id: number
  origem: 'MANUAL' | 'PLUGGY'
  nome: string
  tipo: TipoInvestimento
  tipoRotulo: string
  moeda: Moeda
  valor: number
  valorAplicado: number | null
  dataAplicacao: string | null
  vencimento: string | null
  taxa: string | null
  reserva: boolean
  /** banco de onde veio (só os da Pluggy) */
  banco: string | null
  atualizadoEm: string
}

export interface InvestimentoRequest {
  nome: string
  tipo: TipoInvestimento
  moeda: Moeda
  valor: number
  valorAplicado: number | null
  dataAplicacao: string | null
  vencimento: string | null
  taxa: string | null
}


export interface PatrimonioPorMoeda {
  moeda: Moeda
  contas: number
  investido: number
  total: number
  /** o total desta moeda em reais (null sem cotação) */
  emBrl: number | null
  /** quanto esta moeda mudou no mês, na própria moeda (null sem histórico) */
  variacaoMes: number | null
}

export interface PatrimonioResumo {
  /** tudo em reais pela cotação do app (moeda sem cotação fica de fora) */
  totalBrl: number
  /** cada moeda separada, sem conversão (só as moedas que você tem) */
  porMoeda: PatrimonioPorMoeda[]
  cotacoes: Cotacoes
  variacaoMes: number | null
  contas: { id: number; nome: string; moeda: Moeda; saldo: number; reserva: boolean }[]
  porTipo: { tipo: TipoInvestimento; rotulo: string; moeda: Moeda; valor: number; emBrl: number | null; quantidade: number }[]
  reserva: {
    valorBrl: number
    gastoMensal: number | null
    mesesDeGasto: number
    meses: number | null
    metaMeses: number
    itens: number
  }
  vencimentos: { id: number; nome: string; data: string; dias: number; moeda: Moeda; valor: number }[]
}

export interface PontoEvolucao {
  mes: string
  contas: Partial<Record<Moeda, number>>
  /** null antes de haver fotografia dos investimentos */
  investido: Partial<Record<Moeda, number>> | null
  /** reais por unidade de cada moeda no fim do mês (PTAX) */
  cotacoes: Partial<Record<Moeda, number>>
  contasEmBrl: number
  investidoEmBrl: number | null
  totalBrl: number
}

export interface EvolucaoPatrimonio {
  meses: PontoEvolucao[]
  investimentosDesde: string | null
}

export interface RendimentoPatrimonio {
  aplicado: number
  valor: number
  carteira: number | null
  cdi: number | null
  ipca: number | null
  seFosseCdi: number | null
  ipcaAte: string | null
  itens: {
    id: number
    nome: string
    tipoRotulo: string
    desde: string
    aplicado: number
    valor: number
    rendeu: number
    cdi: number
    ipca: number
  }[]
  semDados: number
  /** aplicado em investimentos fora do real (não entra na comparação com CDI/IPCA) */
  emOutraMoeda: number
  indices: { mes: string; cdi: number; ipca: number | null }[]
}

// ------------------------------------------------------------------- potes

export type SituacaoPote = 'COMPLETO' | 'GUARDAR' | 'ATRASADO' | 'SEM_PRAZO' | 'SEM_META'

export interface Pote {
  id: number
  /** RESERVA acompanha a reserva de emergência do Patrimônio (sem aportes à mão) */
  tipo: 'COMUM' | 'RESERVA'
  nome: string
  icone: string
  cor: string | null
  moeda: Moeda
  meta: number | null
  guardado: number
  percentual: number | null
  falta: number | null
  /** "2027-07" */
  prazo: string | null
  meses: number | null
  porMes: number | null
  situacao: SituacaoPote
  concluidoEm: string | null
}

export interface MovimentoPote {
  id: number
  valor: number
  origem: 'APP' | 'TELEGRAM'
  descricao: string | null
  data: string
  criadoEm: string
}

export interface PoteMovimentado {
  pote: Pote
  movimento: MovimentoPote
  chegouNaMeta: boolean
}
