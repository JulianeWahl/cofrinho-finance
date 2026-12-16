import { formatDayMonth } from './money'

/** Quando a próxima cobrança cai, em palavras e com a data: "em 3 dias · 18/12". */
export function quandoCobra(dias: number, iso: string): string {
  const data = formatDayMonth(iso)
  if (dias < 0) return `atrasada · ${data}`
  if (dias === 0) return `hoje · ${data}`
  if (dias === 1) return `amanhã · ${data}`
  return `em ${dias} dias · ${data}`
}
