import type { Moeda } from '../api/types'

/**
 * Quais contas estão sendo vistas: todas (padrão), todas de uma moeda ou uma conta só.
 * Fica no topo do app e vale para todas as páginas.
 */
export type Scope = { kind: 'todas' } | { kind: 'moeda'; moeda: Moeda } | { kind: 'account'; id: number }

export function scopeKey(s: Scope): string {
  return s.kind === 'todas' ? 'todas' : s.kind === 'moeda' ? `moeda:${s.moeda}` : `conta:${s.id}`
}

export function parseScopeKey(k: string): Scope {
  if (k === 'todas') return { kind: 'todas' }
  return k.startsWith('moeda:') ? { kind: 'moeda', moeda: k.slice(6) as Moeda } : { kind: 'account', id: Number(k.slice(6)) }
}
