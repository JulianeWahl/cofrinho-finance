import type { ItemPrevia } from '../api/types'

export type EstadoLinha = { rotulo: string; tom: 'brand' | 'warning' | 'neutral'; dica?: string }

/** Estado de cada linha da prévia do OFX, sempre escrito (a cor só reforça). */
export function estadoDaLinha(i: ItemPrevia): EstadoLinha {
  if (i.status === 'JA_IMPORTADO') return { rotulo: 'Já importado', tom: 'neutral', dica: 'fica de fora' }
  if (i.status === 'PARECIDO') {
    const p = i.parecido
    const [, m, d] = (p?.data ?? '').split('-')
    return {
      rotulo: 'Parece repetido',
      tom: 'warning',
      dica: p ? `igual a "${p.descricao ?? 'sem descrição'}" de ${d}/${m}${p.origem === 'TELEGRAM' ? ' (bot)' : ''}` : undefined,
    }
  }
  return { rotulo: 'Novo', tom: 'brand' }
}

/** "Parcela 3 de 10 · já prevista", "Parcela 1 de 3 · cria o parcelamento". */
export function rotuloDaParcela(p: NonNullable<ItemPrevia['parcela']>): string {
  const base = `Parcela ${p.numero} de ${p.total}`
  if (p.prevista) return `${base} · já prevista`
  return p.numero < p.total ? `${base} · prevê as próximas` : base
}
