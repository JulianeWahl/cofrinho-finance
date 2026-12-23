import { Avatar } from '../Avatar'

/**
 * O gatinho da conta (um dos 10 dos avatares), no lugar do ícone de banco ou cartão.
 * Decorativo: o nome, o tipo e a moeda da conta sempre aparecem em texto ao lado.
 */
export function GatinhoDaConta({
  gatinho,
  nome,
  className = 'size-9',
  px = 36,
}: {
  gatinho: number | undefined
  nome: string
  className?: string
  px?: number
}) {
  return <Avatar avatar={gatinho} nome={nome} className={`text-body ${className}`} px={px} />
}

/** Um gatinho livre, sorteado: nem o do avatar nem o de outra conta (sem livre, só evita o avatar). */
export function sortearGatinhoLivre(avatar: number | undefined, usados: number[], sorteio = Math.random): number {
  const semAvatar = Array.from({ length: 10 }, (_, i) => i + 1).filter((g) => g !== avatar)
  const livres = semAvatar.filter((g) => !usados.includes(g))
  const opcoes = livres.length > 0 ? livres : semAvatar
  return opcoes[Math.floor(sorteio() * opcoes.length)]
}
