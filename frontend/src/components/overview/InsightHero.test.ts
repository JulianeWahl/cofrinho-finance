import { describe, expect, it } from 'vitest'

import { gradeDosAvisos } from './InsightHero'

describe('grade dos avisos "o cofrinho notou"', () => {
  it('escolhe colunas que dividem a quantidade (sem card sozinho na última linha)', () => {
    expect(gradeDosAvisos(1)).toBe('')
    expect(gradeDosAvisos(2)).toBe('sm:grid-cols-2')
    expect(gradeDosAvisos(3)).toBe('md:grid-cols-3')
    expect(gradeDosAvisos(4)).toBe('sm:grid-cols-2 xl:grid-cols-4')
    expect(gradeDosAvisos(6)).toBe('sm:grid-cols-2 lg:grid-cols-3')
  })
})
