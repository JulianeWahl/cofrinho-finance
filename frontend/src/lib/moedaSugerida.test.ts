import { describe, expect, it } from 'vitest'

import { sugerirMoeda } from './moedaSugerida'

describe('sugerirMoeda', () => {
  it('banco brasileiro sugere reais', () => {
    expect(sugerirMoeda('Nubank', '')).toEqual({ tipo: 'moeda', moeda: 'BRL', banco: 'Nubank' })
    expect(sugerirMoeda('Conta salário', 'Itaú Unibanco')).toEqual({ tipo: 'moeda', moeda: 'BRL', banco: 'Itaú' })
  })
  it('conta de várias moedas pergunta qual', () => {
    expect(sugerirMoeda('Wise', '')).toEqual({ tipo: 'perguntar', banco: 'Wise' })
    expect(sugerirMoeda('Viagem', 'Nomad')).toEqual({ tipo: 'perguntar', banco: 'Nomad' })
    expect(sugerirMoeda('Inter Global', '')).toEqual({ tipo: 'perguntar', banco: 'Inter Global' })
  })
  it('nome desconhecido ou parte de palavra: sem sugestão', () => {
    expect(sugerirMoeda('Carteira', '')).toBeNull()
    expect(sugerirMoeda('Internacional', '')).toBeNull()
  })
})
