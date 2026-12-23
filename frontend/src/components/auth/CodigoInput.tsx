import { useRef } from 'react'
import type { ClipboardEvent, KeyboardEvent } from 'react'

/**
 * Seis caixinhas para o código do e-mail. Colar o código inteiro (em qualquer caixa)
 * preenche todas; apagar volta para a caixa anterior; setas andam entre elas.
 * O celular sugere o código do e-mail/SMS (autocomplete="one-time-code").
 */
export function CodigoInput({
  value,
  onChange,
  onCompleto,
  disabled,
  autoFocus,
}: {
  value: string
  onChange: (v: string) => void
  /** chamado quando o sexto dígito entra */
  onCompleto?: (codigo: string) => void
  disabled?: boolean
  autoFocus?: boolean
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const digitos = Array.from({ length: 6 }, (_, i) => value[i] ?? '')

  const focar = (i: number) => refs.current[Math.max(0, Math.min(5, i))]?.focus()

  const preencher = (inicio: number, texto: string) => {
    const novos = texto.replace(/\D/g, '')
    if (!novos) return
    const lista = [...digitos]
    let i = inicio
    for (const d of novos) {
      if (i > 5) break
      lista[i++] = d
    }
    const codigo = lista.join('').slice(0, 6)
    onChange(codigo)
    focar(i)
    if (codigo.length === 6 && !lista.includes('')) onCompleto?.(codigo)
  }

  const onKeyDown = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digitos[i] && i > 0) {
      e.preventDefault()
      const lista = [...digitos]
      lista[i - 1] = ''
      onChange(lista.join(''))
      focar(i - 1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      focar(i - 1)
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      focar(i + 1)
    }
  }

  const onPaste = (i: number, e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault()
    const colado = e.clipboardData.getData('text')
    // o código inteiro vale em qualquer caixa: começa da primeira
    preencher(colado.replace(/\D/g, '').length >= 6 ? 0 : i, colado)
  }

  return (
    <div role="group" aria-label="Código de 6 dígitos" className="flex justify-between gap-2">
      {digitos.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
          value={d}
          disabled={disabled}
          autoFocus={autoFocus && i === 0}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Dígito ${i + 1} de 6`}
          maxLength={6}
          onChange={(e) => {
            const v = e.target.value
            if (v === '') {
              const lista = [...digitos]
              lista[i] = ''
              onChange(lista.join(''))
            } else {
              // digitou por cima de um dígito: fica só o novo; vários de uma vez (preenchimento
              // automático do celular): espalha pelas caixas
              const so = v.replace(/\D/g, '')
              preencher(i, d && so.length === 2 ? so.replace(d, '') || d : so)
            }
          }}
          onKeyDown={(e) => onKeyDown(i, e)}
          onPaste={(e) => onPaste(i, e)}
          onFocus={(e) => e.target.select()}
          className="h-14 w-full min-w-0 rounded-field border border-border-strong bg-surface text-center text-h2 font-semibold tabular-nums text-text transition-colors duration-fast hover:border-text-muted focus:border-focus disabled:opacity-60"
        />
      ))}
    </div>
  )
}
