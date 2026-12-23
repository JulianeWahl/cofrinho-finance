/**
 * Avatar de gatinho (1 a 10, assets/avatares em 64, 128 e 256 px). Sem número válido (ou
 * enquanto carrega), mostra a inicial do nome. É decorativo (aria-hidden): o nome sempre
 * aparece do lado ou no rótulo de quem o usa.
 */
const ARQUIVOS = import.meta.glob<string>('../assets/avatares/*.webp', { eager: true, import: 'default', query: '?url' })

export const TOTAL_AVATARES = 10

interface Fontes {
  p?: string
  m?: string
  g?: string
}
const MAPA: Record<number, Fontes> = {}
for (const [caminho, url] of Object.entries(ARQUIVOS)) {
  const r = /avatar-(\d+)-(64|128|256)\.webp$/.exec(caminho)
  if (!r) continue
  const f = (MAPA[Number(r[1])] ??= {})
  f[r[2] === '64' ? 'p' : r[2] === '128' ? 'm' : 'g'] = url
}

/** Os números que têm imagem (para a grade de escolha). */
export const AVATARES_DISPONIVEIS = Object.keys(MAPA)
  .map(Number)
  .filter((n) => MAPA[n].p && MAPA[n].m && MAPA[n].g)
  .sort((a, b) => a - b)

export function Avatar({
  nome,
  avatar,
  className = 'size-9 text-body',
  px = 36,
}: {
  nome?: string
  avatar?: number
  className?: string
  /** tamanho exibido, para o navegador escolher 64, 128 ou 256 */
  px?: number
}) {
  const f = avatar ? MAPA[avatar] : undefined
  if (f?.p && f.m && f.g) {
    return (
      <img
        aria-hidden
        alt=""
        src={f.p}
        srcSet={`${f.p} 64w, ${f.m} 128w, ${f.g} 256w`}
        sizes={`${px}px`}
        width={px}
        height={px}
        decoding="async"
        draggable={false}
        className={`shrink-0 rounded-full object-contain select-none ${className}`}
      />
    )
  }
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-full bg-brand-soft font-bold text-brand-text ${className}`}
    >
      {(nome ?? '?').slice(0, 1).toUpperCase()}
    </span>
  )
}
