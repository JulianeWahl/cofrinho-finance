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

/**
 * O que dizer depois de "Procurar assinaturas": o título diz o principal (achou ou não achou;
 * ou o que saiu da lista) e a descrição completa em uma frase.
 */
export function resultadoDaBusca(r: DetectResult): ToastOptions {
  const n = r.criadas.length
  const saiu = r.retiradas.length
  const sobreRetiradas =
    saiu === 0
      ? ''
      : `${listaDeNomes(r.retiradas)} ${saiu === 1 ? 'saiu' : 'saíram'} da lista porque ${saiu === 1 ? 'é conta fixa' : 'são contas fixas'}, não assinatura. Dá para desfazer em "Não são assinaturas".`
  if (n === 0 && saiu === 0) {
    return { tone: 'info', title: 'Nenhuma assinatura nova', description: 'O que se repete todo mês já está na lista.' }
  }
  if (n === 0) {
    return {
      tone: 'success',
      title: saiu === 1 ? `${r.retiradas[0]} saiu da lista` : `${saiu} contas fixas saíram da lista`,
      // o título já diz o que saiu: aqui só o porquê e como desfazer
      description: `${saiu === 1 ? 'É conta fixa' : 'São contas fixas'}, não assinatura. Dá para desfazer em "Não são assinaturas".`,
    }
  }
  return {
    tone: 'success',
    title: n === 1 ? 'Achei 1 assinatura nova' : `Achei ${n} assinaturas novas`,
    description: saiu === 0
      ? `${listaDeNomes(r.criadas.map((s) => s.descricao))}. Se alguma não for assinatura, marque "Não é assinatura".`
      : `${listaDeNomes(r.criadas.map((s) => s.descricao))}. ${sobreRetiradas}`,
  }
}
