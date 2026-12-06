import { describe, expect, it } from 'vitest'

import { buildQuery } from './client'

describe('buildQuery', () => {
  it('ignora parâmetros vazios', () => {
    expect(buildQuery({ accountId: undefined, tipo: '', from: null })).toBe('')
  })
  it('monta a query string', () => {
    expect(buildQuery({ accountId: 3, from: '2026-11-01', page: 0 })).toBe('?accountId=3&from=2026-11-01&page=0')
  })
})
