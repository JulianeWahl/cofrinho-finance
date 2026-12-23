import { chaveDoIcone } from './categoryIcons'

/**
 * Ilustrações 3D das categorias, ligadas pela CHAVE DO ÍCONE (não pelo nome): qualquer categoria
 * com o ícone "carro" ganha o carrinho, mesmo renomeada ou criada pela pessoa. Ícones sem
 * ilustração continuam com o desenho de traço.
 */
const ARQUIVOS = import.meta.glob<string>('../assets/categorias/*.webp', { eager: true, import: 'default', query: '?url' })

/** Ícones que reaproveitam a ilustração de outro. */
const MESMA_DE: Record<string, string> = { dinheiro: 'presente' }

export interface Ilustracao {
  p: string
  g: string
}

const MAPA: Record<string, Ilustracao> = {}
for (const [caminho, url] of Object.entries(ARQUIVOS)) {
  const m = /\/([a-z]+)-(96|192)\.webp$/.exec(caminho)
  if (!m) continue
  const item = (MAPA[m[1]] ??= { p: '', g: '' })
  if (m[2] === '96') item.p = url
  else item.g = url
}

export function ilustracaoDoIcone(icone: string | null | undefined): Ilustracao | null {
  const chave = chaveDoIcone(icone)
  return MAPA[MESMA_DE[chave] ?? chave] ?? null
}
