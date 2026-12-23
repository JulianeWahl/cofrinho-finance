import type { ClipboardEvent, InputHTMLAttributes } from 'react'

import { aplicarColagem, aplicarDigitacao, aplicarInteiro, exibirValor } from '../../lib/mascara'
import { TextInput } from './Field'

type Base = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type' | 'inputMode'>

/** Põe o cursor no fim: a máscara reescreve o texto inteiro a cada dígito. */
function cursorNoFim(el: HTMLInputElement) {
  requestAnimationFrame(() => {
    if (document.activeElement === el) el.setSelectionRange(el.value.length, el.value.length)
  })
}

/**
 * Campo de dinheiro do app inteiro. Formata enquanto digita (123456 → 1.234,56), não deixa
 * passar de 999.999.999,99 (o dígito a mais simplesmente não entra), aceita colar
 * "R$ 1.234,56" e abre o teclado numérico no celular. O valor guardado é o texto formatado.
 */
export function MoneyInput({
  value,
  onChange,
  negativo = false,
  ...props
}: Base & {
  value: string
  onChange: (valor: string) => void
  /** aceita valor negativo (o "-" troca o sinal), como o saldo inicial */
  negativo?: boolean
}) {
  const exibido = exibirValor(value)
  return (
    <TextInput
      {...props}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={exibido}
      onChange={(e) => {
        const novo = aplicarDigitacao(e.target.value, exibido, negativo)
        if (novo !== null) {
          onChange(novo)
          cursorNoFim(e.target)
        }
      }}
      onPaste={(e: ClipboardEvent<HTMLInputElement>) => {
        e.preventDefault()
        const novo = aplicarColagem(e.clipboardData.getData('text'), negativo)
        if (novo !== null) {
          onChange(novo)
          cursorNoFim(e.currentTarget)
        }
      }}
    />
  )
}

/** Número inteiro numa faixa (parcelas, dia do mês): o que passa do máximo não entra. */
export function IntInput({
  value,
  onChange,
  max,
  ...props
}: Base & { value: string; onChange: (valor: string) => void; max: number }) {
  return (
    <TextInput
      {...props}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      maxLength={String(max).length}
      value={value}
      onChange={(e) => {
        const novo = aplicarInteiro(e.target.value, max)
        if (novo !== null) onChange(novo)
      }}
    />
  )
}
