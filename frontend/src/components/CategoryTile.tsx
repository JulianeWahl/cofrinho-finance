import { ICONES, chaveDoIcone, corDoTile, type CorTile } from './categoryIcons'
import { ilustracaoDoIcone } from './ilustracoesCategoria'

/** Classes fixas por cor (o Tailwind só gera as classes que aparecem escritas no código). */
const COR: Record<CorTile, string> = {
  azul: 'bg-tile-azul text-on-tile-azul',
  laranja: 'bg-tile-laranja text-on-tile-laranja',
  turquesa: 'bg-tile-turquesa text-on-tile-turquesa',
  amarelo: 'bg-tile-amarelo text-on-tile-amarelo',
  rosa: 'bg-tile-rosa text-on-tile-rosa',
  verde: 'bg-tile-verde text-on-tile-verde',
  roxo: 'bg-tile-roxo text-on-tile-roxo',
  cinza: 'bg-tile-cinza text-on-tile-cinza',
}

const TAMANHO = {
  xs: { tile: 'size-5 rounded-badge', icone: 'size-3.5' },
  sm: { tile: 'size-9 rounded-control', icone: 'size-4.5' },
  md: { tile: 'size-10 rounded-control', icone: 'size-5' },
  lg: { tile: 'size-12 rounded-card', icone: 'size-6' },
} as const

export function CategoryGlyph({ icone, className = 'size-5' }: { icone: string | null | undefined; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={`shrink-0 ${className}`}
    >
      {ICONES[chaveDoIcone(icone)].desenho}
    </svg>
  )
}

/**
 * Ícone da categoria num quadradinho com a cor dela. É decorativo (aria-hidden): o nome da
 * categoria sempre aparece do lado. Com `ilustrada`, mostra a ilustração 3D do ícone (se houver)
 * num fundinho claro: só nos lugares maiores; as listas densas ficam com o traço.
 */
export function CategoryTile({
  icone,
  cor,
  size = 'md',
  ilustrada = false,
}: {
  icone: string | null | undefined
  cor?: string | null
  size?: keyof typeof TAMANHO
  ilustrada?: boolean
}) {
  const t = TAMANHO[size]
  const ilustracao = ilustrada ? ilustracaoDoIcone(icone) : null
  if (ilustracao) {
    return (
      <span aria-hidden className={`flex shrink-0 items-center justify-center bg-fundo-ilustracao p-0.5 ${t.tile}`}>
        <img src={ilustracao.p} srcSet={`${ilustracao.p} 96w, ${ilustracao.g} 192w`} sizes="48px" alt="" className="size-full object-contain" />
      </span>
    )
  }
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center ${t.tile} ${COR[corDoTile(icone, cor)]}`}>
      <CategoryGlyph icone={icone} className={t.icone} />
    </span>
  )
}
