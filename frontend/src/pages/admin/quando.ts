/** "2026-12-25T13:05:00Z" → "25/12 às 10:05" (no fuso deste aparelho). */
export function quando(instante: string): string {
  const d = new Date(instante)
  const dia = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  return `${dia} às ${hora}`
}

/** "2026-12-23" → "23/12/2026" (dia sem fuso: não passa pelo Date). */
export function dia(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${a}`
}

/** "2026-12-23" → "23/12" */
export function diaCurto(iso: string): string {
  const [, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}`
}
