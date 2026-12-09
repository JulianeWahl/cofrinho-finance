/** Meses no formato da API ("AAAA-MM"), sem passar por Date com fuso. */

const NOMES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]
const DIAS_SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

const pad = (n: number) => String(n).padStart(2, '0')

/** "AAAA-MM-DD" de hoje, no fuso do navegador. */
export function todayIso(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function currentMonth(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}`
}

export function addMonths(ym: string, n: number): string {
  const [y, m] = ym.split('-').map(Number)
  const total = y * 12 + (m - 1) + n
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}`
}

export function daysInMonth(ym: string): number {
  const [y, m] = ym.split('-').map(Number)
  return new Date(y, m, 0).getDate()
}

export function monthRange(ym: string): { from: string; to: string } {
  return { from: `${ym}-01`, to: `${ym}-${pad(daysInMonth(ym))}` }
}

/** "2026-12" → "dezembro". */
export function monthName(ym: string): string {
  return NOMES[Number(ym.split('-')[1]) - 1]
}

/** "2026-12" → "dezembro de 2026". */
export function monthLabel(ym: string): string {
  return `${monthName(ym)} de ${ym.split('-')[0]}`
}

/** "2026-12-05" → "sexta, 5 de dezembro" (+ " de 2025" se for de outro ano). */
export function dayLabel(iso: string, today = new Date()): string {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  const base = `${DIAS_SEMANA[date.getDay()]}, ${d} de ${NOMES[m - 1]}`
  return y === today.getFullYear() ? base : `${base} de ${y}`
}

/** Hoje/ontem em relação a hoje, senão dayLabel. */
export function relativeDayLabel(iso: string, today = new Date()): string {
  const t = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`
  const y = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  const ontem = `${y.getFullYear()}-${pad(y.getMonth() + 1)}-${pad(y.getDate())}`
  if (iso === t) return 'Hoje'
  if (iso === ontem) return 'Ontem'
  const label = dayLabel(iso, today)
  return label.charAt(0).toUpperCase() + label.slice(1)
}

/** Dia da semana ISO (1 = segunda … 7 = domingo) de uma data "AAAA-MM-DD". */
export function isoWeekday(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  const js = new Date(y, m - 1, d).getDay()
  return js === 0 ? 7 : js
}
