import type { Moeda } from '../api/types'

/**
 * O que está sendo visto: todas as contas de uma moeda (padrão) ou uma conta só.
 * Fica no topo do app e vale para todas as páginas.
 */
export type Scope = { kind: 'moeda'; moeda: Moeda } | { kind: 'account'; id: number }

export function scopeKey(s: Scope): string {
  return s.kind === 'moeda' ? `moeda:${s.moeda}` : `conta:${s.id}`
}

export function parseScopeKey(k: string): Scope {
  return k.startsWith('moeda:') ? { kind: 'moeda', moeda: k.slice(6) as Moeda } : { kind: 'account', id: Number(k.slice(6)) }
}
