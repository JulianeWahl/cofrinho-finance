import { ilustracaoDoIcone, type Especial } from './ilustracoesCategoria'

/** Tamanho do quadradinho e o `sizes` da imagem (o navegador escolhe 48, 96 ou 192 px). */
const TAMANHO = {
  xs: { tile: 'size-5 rounded-badge p-px', sizes: '20px' },
  sm: { tile: 'size-9 rounded-control p-0.5', sizes: '36px' },
  md: { tile: 'size-10 rounded-control p-0.5', sizes: '40px' },
  lg: { tile: 'size-12 rounded-card p-0.5', sizes: '48px' },
} as const

/**
 * Ilustração 3D da categoria (ou de um especial: transferência, pagamento de fatura, entrada e
 * saída sem categoria), sempre sobre o fundinho claro. É decorativa (aria-hidden): o nome
 * sempre aparece do lado.
 */
export function CategoryTile({
  icone,
  especial,
  size = 'md',
}: {
  icone?: string | null
  especial?: Especial
  size?: keyof typeof TAMANHO
}) {
  const t = TAMANHO[size]
  const i = ilustracaoDoIcone(icone, especial)
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center bg-fundo-ilustracao ${t.tile}`}>
      <img
        src={i.m}
        srcSet={`${i.p} 48w, ${i.m} 96w, ${i.g} 192w`}
        sizes={t.sizes}
        alt=""
        loading="lazy"
        decoding="async"
        className="size-full object-contain"
      />
    </span>
  )
}
