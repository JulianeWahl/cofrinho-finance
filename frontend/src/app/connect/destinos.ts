import type { Account, ContaBanco, Moeda } from '../../api/types'

/** Para onde vai cada conta do banco: conta nova, uma conta que já existe ou lugar nenhum. */
export type Destino = 'nova' | 'pular' | `conta:${number}`

function normaliza(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

export function combina(conta: ContaBanco, a: Account): boolean {
  const cartao = conta.tipo === 'CREDIT'
  return (a.tipo === 'CARTAO') === cartao && (!conta.moeda || a.moeda === conta.moeda)
}

/**
 * Sugestão inicial para cada conta do banco, em ordem: a ligação que já existe;
 * uma conta do cofrinho do mesmo tipo e moeda com o nome do banco; senão, criar nova.
 * Uma conta do cofrinho nunca é sugerida duas vezes.
 */
export function sugerirDestinos(contas: ContaBanco[], banco: string, accounts: Account[], emUso: Set<number>): Destino[] {
  const usadas = new Set(emUso)
  const chave = normaliza(banco).split(/\s+/)[0] ?? ''
  return contas.map((conta) => {
    if (conta.accountId !== null) {
      usadas.add(conta.accountId)
      return `conta:${conta.accountId}` as const
    }
    // moeda que o cofrinho não acompanha: começa em "não importar" (a tela explica)
    if (moedaDe(conta) === null) return 'pular'
    const achada = accounts.find(
      (a) =>
        !usadas.has(a.id) &&
        combina(conta, a) &&
        chave.length > 1 &&
        normaliza(`${a.nome} ${a.instituicao ?? ''}`).includes(chave),
    )
    if (achada) {
      usadas.add(achada.id)
      return `conta:${achada.id}` as const
    }
    return 'nova'
  })
}

/** Nome da conta nova criada a partir de uma conta do banco. */
export function nomeNovo(conta: ContaBanco, banco: string): string {
  const n = normaliza(conta.nome).includes(normaliza(banco)) ? conta.nome : `${banco} · ${conta.nome}`
  return n.slice(0, 60)
}

/**
 * Moeda da conta nova, a mesma que o banco informa. Sem informação, reais; moeda que o
 * cofrinho não acompanha (ex.: GBP): null, e a tela avisa em vez de criar em outra moeda.
 */
export function moedaDe(conta: ContaBanco): Moeda | null {
  if (!conta.moeda) return 'BRL'
  const m = conta.moeda.toUpperCase()
  return m === 'BRL' || m === 'EUR' || m === 'USD' ? m : null
}
