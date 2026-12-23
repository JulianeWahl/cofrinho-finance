// @vitest-environment jsdom
/**
 * 21e: limites de entrada na tela, um teste por regra (as mesmas do servidor, em
 * docs/limites.md), e texto de quem usa sempre mostrado como texto.
 */
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { ApiError, erroDoCampo } from '../api/client'
import type { Transaction } from '../api/types'
import { TransactionRow } from '../components/transactions/TransactionRow'
import { Field, TextInput } from '../components/ui'
import {
  contagem,
  erroArquivoOfx,
  erroCodigo,
  erroData,
  erroDia,
  erroEmail,
  erroParcelas,
  erroValor,
  LIMITES,
  limitesDeData,
  MSG,
  temErro,
} from '../lib/limites'
import { medirSenha } from '../lib/senha'

afterEach(cleanup)

const HOJE = new Date(2026, 11, 23)

describe('valor', () => {
  it('positivo, até 2 casas e até 999.999.999,99', () => {
    expect(erroValor('')).toBeNull()
    expect(erroValor('42,90')).toBeNull()
    expect(erroValor('1.234,56')).toBeNull()
    expect(erroValor('999.999.999,99')).toBeNull()
    expect(erroValor('0')).toBe(MSG.valorZero)
    expect(erroValor('-5')).toBe(MSG.valorZero)
    expect(erroValor('1,234')).toBe(MSG.valorCasas)
    expect(erroValor('1.000.000.000,00')).toBe(MSG.valorMaximo)
    expect(erroValor('abc')).toBe(MSG.valorFormato)
  })

  it('saldo aceita negativo e zero; limite aceita zero', () => {
    expect(erroValor('-2.500,00', 'qualquer')).toBeNull()
    expect(erroValor('0', 'qualquer')).toBeNull()
    expect(erroValor('0', 'zero-ou-mais')).toBeNull()
    expect(erroValor('-1', 'zero-ou-mais')).toBe(MSG.valorNegativo)
    expect(erroValor('-1.000.000.000', 'qualquer')).toBe(MSG.valorMaximo)
  })
})

describe('datas, dias e parcelas', () => {
  it('data de 2000 até um ano à frente', () => {
    expect(erroData('2000-01-01', HOJE)).toBeNull()
    expect(erroData('2027-12-23', HOJE)).toBeNull()
    expect(erroData('1999-12-31', HOJE)).toBe('Escolha uma data entre 2000 e 2027.')
    expect(erroData('2027-12-24', HOJE)).not.toBeNull()
    expect(limitesDeData(HOJE)).toEqual({ min: '2000-01-01', max: '2027-12-23' })
  })

  it('dia de 1 a 31', () => {
    expect(erroDia('1')).toBeNull()
    expect(erroDia('31')).toBeNull()
    expect(erroDia('0')).toBe(MSG.dia)
    expect(erroDia('32')).toBe(MSG.dia)
    expect(erroDia('3,5')).toBe(MSG.dia)
  })

  it('parcelas novas de 2 a 48', () => {
    expect(erroParcelas('2')).toBeNull()
    expect(erroParcelas('48')).toBeNull()
    expect(erroParcelas('1')).toBe(MSG.parcelas)
    expect(erroParcelas('49')).toBe(MSG.parcelas)
  })
})

describe('conta e acesso', () => {
  it('e-mail sem espaços, até 254', () => {
    expect(erroEmail('ana@exemplo.com')).toBeNull()
    expect(erroEmail(' ana@exemplo.com ')).toBeNull()
    expect(erroEmail('ana @exemplo.com')).toBe(MSG.email)
    expect(erroEmail('ana')).toBe(MSG.email)
    expect(erroEmail(`${'a'.repeat(250)}@x.com`)).toBe(MSG.email)
  })

  it('código de 6 números', () => {
    expect(erroCodigo('123456')).toBeNull()
    expect(erroCodigo('12a456')).toBe(MSG.codigo)
    expect(erroCodigo('12345')).toBe(MSG.codigo)
  })

  it('senha nova de 8 a 64', () => {
    expect(medirSenha('meu gato ama sardinha').aceita).toBe(true)
    expect(medirSenha('curta').aceita).toBe(false)
    const longa = medirSenha('meu gato ama sardinha '.repeat(3))
    expect(longa.aceita).toBe(false)
    expect(longa.dica).toBe(MSG.senhaMaxima)
  })

  it('nomes até 60 e descrições até 140, com contagem perto do fim', () => {
    expect(LIMITES.nome).toBe(60)
    expect(LIMITES.descricao).toBe(140)
    expect(contagem('a'.repeat(100), 140)).toBeUndefined()
    expect(contagem('a'.repeat(125), 140)).toBe('125 de 140 caracteres')
  })
})

describe('arquivo OFX', () => {
  it('só .ofx e até 5 MB', () => {
    expect(erroArquivoOfx({ name: 'extrato.OFX', size: 1000 })).toBeNull()
    expect(erroArquivoOfx({ name: 'extrato.csv', size: 1000 })).toBe(MSG.ofxExtensao)
    expect(erroArquivoOfx({ name: 'foto.png', size: 1000 })).toBe(MSG.ofxExtensao)
    expect(erroArquivoOfx({ name: 'extrato.ofx', size: LIMITES.ofxBytes + 1 })).toBe(MSG.ofxTamanho)
  })
})

describe('erros do servidor', () => {
  it('a mensagem de cada campo vem do 400 e vai para perto do campo', () => {
    const e = new ApiError(400, 'Use até 140 caracteres.', undefined, { descricao: 'Use até 140 caracteres.' })
    expect(erroDoCampo(e, 'descricao')).toBe('Use até 140 caracteres.')
    expect(erroDoCampo(e, 'valor')).toBeUndefined()
    expect(erroDoCampo(new Error('x'), 'descricao')).toBeUndefined()
    expect(temErro({ a: null, b: undefined })).toBe(false)
    expect(temErro({ a: null, b: 'erro' })).toBe(true)
  })

  it('o campo mostra a mensagem ao lado', () => {
    render(
      <Field label="Valor" error={MSG.valorMaximo}>
        <TextInput aria-invalid value="1.000.000.000" readOnly />
      </Field>,
    )
    expect(screen.getByText(MSG.valorMaximo)).toBeTruthy()
    expect(screen.getByLabelText(/Valor/).getAttribute('aria-invalid')).toBe('true')
  })
})

describe('texto como texto', () => {
  it('um <script> na descrição aparece escrito, sem virar HTML', () => {
    const t: Transaction = {
      id: 1,
      accountId: 1,
      accountNome: 'Conta',
      moeda: 'BRL',
      categoryId: 2,
      categoryNome: 'Mercado',
      categoryIcone: 'mercado',
      tipo: 'DESPESA',
      valor: 1,
      descricao: '<script>alert(1)</script><img src=x onerror=alert(2)>',
      data: '2026-12-10',
      criadoEm: '2026-12-10T10:00:00',
      oculta: false,
      transferId: null,
      installmentPlanId: null,
      parcelaNumero: null,
      totalParcelas: null,
      origem: 'MANUAL',
    }
    const { container } = render(
      <ul>
        <TransactionRow t={t} exibir={(value, currency) => ({ value, currency })} onToggleOculta={() => {}} busy={false} />
      </ul>,
    )
    expect(screen.getByText(t.descricao!)).toBeTruthy()
    expect(container.querySelector('script')).toBeNull()
    expect(container.querySelector('img[src="x"]')).toBeNull()
  })
})
