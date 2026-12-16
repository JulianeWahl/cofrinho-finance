import type { DetectResult } from '../api/types'
import type { ToastOptions } from '../components/ui'
import { formatDayMonth } from './money'

/** Quando a próxima cobrança cai, em palavras e com a data: "em 3 dias · 18/12". */
export function quandoCobra(dias: number, iso: string): string {
  const data = formatDayMonth(iso)
  if (dias < 0) return `atrasada · ${data}`
  if (dias === 0) return `hoje · ${data}`
  if (dias === 1) return `amanhã · ${data}`
  return `em ${dias} dias · ${data}`
}

/** Juntar nomes: "Netflix", "Netflix e Spotify", "Netflix, Spotify e Software". */
export function listaDeNomes(nomes: string[]): string {
  if (nomes.length <= 1) return nomes.join('')
  return `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`
}

/** O que dizer depois de "Procurar assinaturas" (uma ideia só: achou ou não achou). */
export function resultadoDaBusca(r: DetectResult): ToastOptions {
  const n = r.criadas.length
  if (n === 0) {
    return { tone: 'info', title: 'Nenhuma assinatura nova', description: 'O que se repete todo mês já está na lista.' }
  }
  return {
    tone: 'success',
    title: n === 1 ? 'Achei 1 assinatura nova' : `Achei ${n} assinaturas novas`,
    description: `${listaDeNomes(r.criadas.map((s) => s.descricao))}. Se alguma não for assinatura, marque "Não é assinatura".`,
  }
}
