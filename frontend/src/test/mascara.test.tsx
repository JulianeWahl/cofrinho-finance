// @vitest-environment jsdom
/** Campos de valor com máscara: digitar, colar, apagar e o limite de 999.999.999,99. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'

import { IntInput, MoneyInput } from '../components/ui'
import { aplicarColagem, aplicarDigitacao, aplicarInteiro, centavosDeTexto, exibirValor } from '../lib/mascara'
import { parseMoney } from '../lib/money'

afterEach(cleanup)

/** Digita como no teclado: cada tecla acrescenta um caractere ao que está no campo. */
function digitar(el: HTMLInputElement, teclas: string) {
  for (const t of teclas) fireEvent.change(el, { target: { value: el.value + t } })
}
function apagar(el: HTMLInputElement, vezes = 1) {
  for (let i = 0; i < vezes; i++) fireEvent.change(el, { target: { value: el.value.slice(0, -1) } })
}
function colar(el: HTMLInputElement, texto: string) {
  fireEvent.paste(el, { clipboardData: { getData: () => texto } })
}

function Valor({ negativo = false, inicial = '' }: { negativo?: boolean; inicial?: string }) {
  const [v, setV] = useState(inicial)
  return (
    <>
      <label htmlFor="v">Valor</label>
      <MoneyInput id="v" value={v} onChange={setV} negativo={negativo} />
      <output>{String(parseMoney(v))}</output>
    </>
  )
}

function Parcelas() {
  const [v, setV] = useState('')
  return (
    <>
      <label htmlFor="p">Parcelas</label>
      <IntInput id="p" max={48} value={v} onChange={setV} />
    </>
  )
}

const campo = (nome: string) => screen.getByLabelText(nome) as HTMLInputElement

describe('MoneyInput', () => {
  it('monta o valor enquanto digita: 123456 vira 1.234,56', () => {
    render(<Valor />)
    const el = campo('Valor')
    expect(el.getAttribute('inputmode')).toBe('decimal')
    digitar(el, '1')
    expect(el.value).toBe('0,01')
    digitar(el, '23456')
    expect(el.value).toBe('1.234,56')
    expect(screen.getByRole('status').textContent).toBe('1234.56')
  })

  it('letras e símbolos não entram', () => {
    render(<Valor />)
    const el = campo('Valor')
    digitar(el, '4a2,9x0')
    expect(el.value).toBe('42,90')
  })

  it('apagar tira o último dígito, até ficar vazio', () => {
    render(<Valor />)
    const el = campo('Valor')
    digitar(el, '123456')
    apagar(el)
    expect(el.value).toBe('123,45')
    apagar(el, 5)
    expect(el.value).toBe('')
  })

  it('não deixa passar de 999.999.999,99: o dígito a mais não entra', () => {
    render(<Valor />)
    const el = campo('Valor')
    digitar(el, '99999999999')
    expect(el.value).toBe('999.999.999,99')
    digitar(el, '9')
    expect(el.value).toBe('999.999.999,99')
  })

  it('cola "1.234,56", "1234,56" e "R$ 1.234,56"', () => {
    render(<Valor />)
    const el = campo('Valor')
    for (const texto of ['1.234,56', '1234,56', 'R$ 1.234,56']) {
      colar(el, texto)
      expect(el.value).toBe('1.234,56')
    }
    colar(el, '5.000')
    expect(el.value).toBe('5.000,00')
  })

  it('colar acima do máximo ou algo que não é valor não muda nada', () => {
    render(<Valor />)
    const el = campo('Valor')
    digitar(el, '4290')
    colar(el, '1.000.000.000,00')
    expect(el.value).toBe('42,90')
    colar(el, 'abacate')
    expect(el.value).toBe('42,90')
  })

  it('valor que já vem do servidor aparece formatado', () => {
    render(<Valor inicial="5000,5" />)
    expect(campo('Valor').value).toBe('5.000,50')
  })

  it('saldo inicial aceita negativo com "-"', () => {
    render(<Valor negativo />)
    const el = campo('Valor')
    digitar(el, '-1050')
    expect(el.value).toBe('-10,50')
    expect(screen.getByRole('status').textContent).toBe('null') // parseMoney é só para positivos
  })
})

describe('IntInput', () => {
  it('parcelas: só de 1 a 48, nada além do máximo', () => {
    render(<Parcelas />)
    const el = campo('Parcelas')
    expect(el.getAttribute('inputmode')).toBe('numeric')
    digitar(el, '4')
    digitar(el, '9')
    expect(el.value).toBe('4')
    digitar(el, '8')
    expect(el.value).toBe('48')
    apagar(el, 2)
    digitar(el, '0')
    expect(el.value).toBe('')
    digitar(el, '1x2')
    expect(el.value).toBe('12')
  })
})

describe('funções da máscara', () => {
  it('leem e formatam', () => {
    expect(centavosDeTexto('R$ 1.234,56')).toBe(123456)
    expect(centavosDeTexto('1234.5')).toBe(123450)
    expect(centavosDeTexto('1,234')).toBeNull()
    expect(exibirValor('55.9')).toBe('55,90')
    expect(aplicarDigitacao('0,012', '0,01', false)).toBe('0,12')
    expect(aplicarDigitacao('999.999.999,999', '999.999.999,99', false)).toBeNull()
    expect(aplicarColagem('-10', false)).toBeNull()
    expect(aplicarColagem('-10', true)).toBe('-10,00')
    expect(aplicarInteiro('32', 31)).toBeNull()
    expect(aplicarInteiro('31', 31)).toBe('31')
  })
})
