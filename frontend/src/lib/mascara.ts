/**
 * Máscaras dos campos numéricos. O valor em dinheiro é digitado em centavos: cada
 * dígito entra pela direita (1 → 0,01; 12 → 0,12; 123456 → 1.234,56), como numa
 * maquininha. Nada além do máximo entra, nem digitando nem colando.
 */
import { LIMITES } from './limites'

/** 999.999.999,99 em centavos. */
export const MAX_CENTAVOS = Math.round(LIMITES.valorMaximo * 100)
const MAX_DIGITOS = String(MAX_CENTAVOS).length

const FORMATO = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** 123456 → "1.234,56"; negativo ganha "-" na frente. */
export function formatarCentavos(centavos: number): string {
  const s = FORMATO.format(Math.abs(centavos) / 100)
  return centavos < 0 ? `-${s}` : s
}

/**
 * Texto livre (colado, ou o valor que já vem do servidor) → centavos, ou null se não
 * é um valor. Aceita "1.234,56", "1234,56", "R$ 1.234,56", "1234.5", "5.000" e "-10".
 */
export function centavosDeTexto(texto: string): number | null {
  let s = texto.replace(/R\$|US\$|€|\s/g, '')
  const negativo = s.startsWith('-') || s.startsWith('−')
  if (negativo) s = s.slice(1)
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null
  const c = Math.round(Number(s) * 100)
  return negativo ? -c : c
}

/** O que o campo mostra para um valor guardado (formatado, se for um valor). */
export function exibirValor(valor: string): string {
  if (valor === '' || valor === '-') return valor
  const c = centavosDeTexto(valor)
  return c === null ? valor : formatarCentavos(c)
}

/**
 * O que a pessoa acabou de deixar no campo → o novo valor formatado, ou null quando a
 * mudança não pode entrar (passaria do máximo). Só os dígitos contam; "-" troca o sinal
 * quando o campo aceita negativo.
 */
export function aplicarDigitacao(bruto: string, anterior: string, aceitaNegativo: boolean): string | null {
  const digitos = bruto.replace(/\D/g, '').replace(/^0+/, '')
  const tinhaMenos = anterior.startsWith('-')
  const temMenos = bruto.includes('-') || bruto.includes('−')
  // "-" digitado de novo num campo que já era negativo tira o sinal
  const menos = aceitaNegativo && (tinhaMenos ? (bruto.match(/[-−]/g)?.length ?? 0) === 1 : temMenos)
  if (digitos.length > MAX_DIGITOS || Number(digitos || '0') > MAX_CENTAVOS) return null
  if (digitos === '') return menos ? '-' : ''
  const c = Number(digitos)
  return formatarCentavos(menos ? -c : c)
}

/** Valor colado → formatado, ou null se não é um valor ou passa do máximo. */
export function aplicarColagem(colado: string, aceitaNegativo: boolean): string | null {
  const c = centavosDeTexto(colado.trim())
  if (c === null || Math.abs(c) > MAX_CENTAVOS || (c < 0 && !aceitaNegativo)) return null
  return formatarCentavos(c)
}

/**
 * Inteiro numa faixa (parcelas 2 a 48, dia 1 a 31): só dígitos, sem zero à esquerda e
 * nunca acima do máximo. Abaixo do mínimo pode, enquanto se digita ("1" a caminho de "12").
 */
export function aplicarInteiro(bruto: string, max: number): string | null {
  const digitos = bruto.replace(/\D/g, '')
  if (digitos === '') return ''
  if (digitos.startsWith('0') || Number(digitos) > max) return null
  return digitos
}
