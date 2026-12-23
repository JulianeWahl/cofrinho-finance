import { describe, expect, it } from 'vitest'

import { medirSenha } from './senha'

describe('medidor de senha (mesmas regras do servidor)', () => {
  it('vazia não mede nada', () => {
    expect(medirSenha('')).toMatchObject({ nivel: 0, aceita: false })
  })

  it('curta, comum, repetida ou com o e-mail não passa', () => {
    expect(medirSenha('abc12')).toMatchObject({ nivel: 1, aceita: false, dica: 'Faltam 3 caracteres.' })
    expect(medirSenha('abcdefg')).toMatchObject({ dica: 'Falta 1 caractere.' })
    expect(medirSenha('12345678').aceita).toBe(false)
    expect(medirSenha('Password1').aceita).toBe(false)
    expect(medirSenha('aaaaabbb').aceita).toBe(false)
    expect(medirSenha('mariana-1999', 'mariana@x.com').aceita).toBe(false)
    expect(medirSenha('x'.repeat(73)).aceita).toBe(false)
  })

  it('aceita a partir de 8 e sobe com tamanho e variedade', () => {
    expect(medirSenha('girassol')).toMatchObject({ nivel: 2, aceita: true, rotulo: 'Razoável' })
    expect(medirSenha('Girassol#27')).toMatchObject({ nivel: 3, rotulo: 'Boa' })
    expect(medirSenha('meu gato ama sardinha')).toMatchObject({ nivel: 4, rotulo: 'Forte' })
  })
})
