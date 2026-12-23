import { describe, expect, it } from 'vitest'
import { primeiroNome } from '../lib/nome'

describe('primeiroNome', () => {
  it('pega o primeiro nome com inicial maiúscula, mesmo com o perfil em minúsculas', () => {
    expect(primeiroNome('juliane wahl')).toBe('Juliane')
    expect(primeiroNome('  ana  demo ')).toBe('Ana')
    expect(primeiroNome('Élida')).toBe('Élida')
    expect(primeiroNome('')).toBeUndefined()
    expect(primeiroNome(undefined)).toBeUndefined()
  })
})
