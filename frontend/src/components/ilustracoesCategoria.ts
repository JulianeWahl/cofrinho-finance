import { chaveDoIcone } from './categoryIcons'

/**
 * Ilustrações 3D (assets/categorias, em 48, 96 e 192 px), ligadas pela CHAVE DO ÍCONE (não pelo
 * nome): qualquer categoria com o ícone "carro" ganha o carrinho, mesmo renomeada ou criada pela
 * pessoa. Além das chaves de categoria há as especiais, que aparecem no lugar da categoria:
 * transferência, pagamento de fatura, entrada e saída sem categoria.
 */
const ARQUIVOS = import.meta.glob<string>('../assets/categorias/*.webp', { eager: true, import: 'default', query: '?url' })

export type Especial = 'transferencia' | 'pagamento-fatura' | 'entrada' | 'saida'

export interface Ilustracao {
  /** 48 px */
  p: string
  /** 96 px */
  m: string
  /** 192 px */
  g: string
}

const MAPA: Record<string, Partial<Ilustracao>> = {}
for (const [caminho, url] of Object.entries(ARQUIVOS)) {
  const r = /\/([a-z-]+)-(48|96|192)\.webp$/.exec(caminho)
  if (!r) continue
  const item = (MAPA[r[1]] ??= {})
  item[r[2] === '48' ? 'p' : r[2] === '96' ? 'm' : 'g'] = url
}

/** Ilustração de uma chave de categoria (desconhecida vira a etiqueta) ou de um especial. */
export function ilustracaoDoIcone(icone: string | null | undefined, especial?: Especial): Ilustracao {
  const achada = MAPA[especial ?? chaveDoIcone(icone)] ?? MAPA.etiqueta ?? {}
  return { p: achada.p ?? '', m: achada.m ?? achada.p ?? '', g: achada.g ?? achada.m ?? '' }
}
