import type { ReactNode } from 'react'

import type { ChartRow } from './ChartTable'

/** Um dia de uma série acumulada contra a série comparada (os dois valores já somados até o dia). */
export interface PontoAcumulado {
  /** AAAA-MM-DD do dia principal */
  data: string
  /** AAAA-MM-DD do dia comparado (período anterior) */
  comparada: string
  a: number | null
  b: number | null
}

const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

/** "17 a 23/12" ou, virando o mês, "28/11 a 03/12". */
export function faixaDeDias(inicio: string, fim: string): string {
  if (inicio === fim) return dm(inicio)
  return inicio.slice(5, 7) === fim.slice(5, 7) ? `${inicio.slice(8, 10)} a ${dm(fim)}` : `${dm(inicio)} a ${dm(fim)}`
}

/**
 * Linhas da tabela de um gráfico acumulado: data principal com a comparada embaixo, e os
 * dias seguidos em que nenhuma das duas séries gastou viram uma linha só ("17 a 23/12 · sem gastos").
 */
export function linhasAcumuladas(
  pontos: PontoAcumulado[],
  celula: (v: number | null) => ReactNode,
): ChartRow[] {
  const linhas: ChartRow[] = []
  let quieto: PontoAcumulado[] = []
  const fechar = () => {
    if (!quieto.length) return
    const ini = quieto[0].data
    const fim = quieto.at(-1)!.data
    linhas.push({ key: `q-${ini}`, cells: { dia: faixaDeDias(ini, fim) }, resumo: 'sem gastos' })
    quieto = []
  }
  pontos.forEach((p, i) => {
    const ant = pontos[i - 1]
    const semGasto = ant ? p.a === ant.a && p.b === ant.b : (p.a ?? 0) === 0 && (p.b ?? 0) === 0
    if (semGasto) {
      quieto.push(p)
      return
    }
    fechar()
    linhas.push({
      key: p.data,
      cells: { dia: { principal: dm(p.data), sub: `vs. ${dm(p.comparada)}` }, a: celula(p.a), b: celula(p.b) },
    })
  })
  fechar()
  return linhas
}
