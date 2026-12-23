/**
 * Limites de entrada, os mesmos do servidor (Limites.java) e do bot. O inventário
 * completo, com o antes e o depois, está em docs/limites.md.
 *
 * Cada função devolve a mensagem para mostrar ao lado do campo, ou null quando está tudo
 * certo. Campo vazio devolve null: o "obrigatório" fica com o próprio navegador.
 */

export const LIMITES = {
  email: 254,
  senhaMinima: 8,
  senhaMaxima: 64,
  codigo: 6,
  nome: 60,
  descricao: 140,
  valorMaximo: 999_999_999.99,
  anoMinimo: 2000,
  parcelasMinimas: 2,
  parcelasMaximas: 48,
  ofxBytes: 5 * 1024 * 1024,
} as const

export const MSG = {
  valorFormato: 'Digite um valor como 42,90.',
  valorZero: 'Digite um valor maior que zero.',
  valorCasas: 'Use no máximo 2 casas decimais.',
  valorMaximo: 'O valor máximo é 999.999.999,99.',
  valorNegativo: 'O valor não pode ser negativo.',
  dia: 'Escolha um dia de 1 a 31.',
  parcelas: `Escolha de ${LIMITES.parcelasMinimas} a ${LIMITES.parcelasMaximas} parcelas.`,
  email: `Digite um e-mail válido, com até ${LIMITES.email} caracteres.`,
  codigo: `O código tem ${LIMITES.codigo} números.`,
  senhaMaxima: `A senha pode ter até ${LIMITES.senhaMaxima} caracteres.`,
  ofxTamanho: 'Arquivo grande demais (máx. 5 MB); exporte um período menor.',
  ofxExtensao: 'Envie um arquivo .ofx (o extrato exportado pelo banco).',
} as const

export type Sinal = 'positivo' | 'zero-ou-mais' | 'qualquer'

/** "1.234,56", "1234,5", "42.90", "-10" → número e casas decimais digitadas; null se não é número. */
export function lerValor(texto: string): { n: number; casas: number } | null {
  let s = texto.replace(/R\$|€|US\$|\s/g, '')
  const negativo = s.startsWith('-') || s.startsWith('−')
  if (negativo) s = s.slice(1)
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '')
  if (!/^\d+(\.\d+)?$/.test(s)) return null
  const casas = s.includes('.') ? s.split('.')[1].replace(/0+$/, '').length : 0
  const n = Number(s)
  return { n: negativo ? -n : n, casas }
}

export function erroValor(texto: string, sinal: Sinal = 'positivo'): string | null {
  if (!texto.trim()) return null
  const v = lerValor(texto)
  if (!v) return MSG.valorFormato
  if (sinal === 'positivo' && v.n <= 0) return MSG.valorZero
  if (sinal === 'zero-ou-mais' && v.n < 0) return MSG.valorNegativo
  if (v.casas > 2) return MSG.valorCasas
  if (Math.abs(v.n) > LIMITES.valorMaximo) return MSG.valorMaximo
  return null
}

/** Data de lançamento: de 2000 até um ano à frente. */
export function erroData(iso: string, hoje = new Date()): string | null {
  if (!iso) return null
  const anoMaximo = hoje.getFullYear() + 1
  const msg = `Escolha uma data entre ${LIMITES.anoMinimo} e ${anoMaximo}.`
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return msg
  const limite = new Date(hoje)
  limite.setFullYear(anoMaximo)
  const maxIso = `${limite.getFullYear()}-${String(limite.getMonth() + 1).padStart(2, '0')}-${String(limite.getDate()).padStart(2, '0')}`
  return iso < `${LIMITES.anoMinimo}-01-01` || iso > maxIso ? msg : null
}

/** Atributos min/max do campo de data, para o calendário do navegador já respeitar o limite. */
export function limitesDeData(hoje = new Date()): { min: string; max: string } {
  const d = new Date(hoje)
  d.setFullYear(d.getFullYear() + 1)
  const max = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  return { min: `${LIMITES.anoMinimo}-01-01`, max }
}

export function erroDia(texto: string): string | null {
  if (!texto.trim()) return null
  const n = Number(texto)
  return Number.isInteger(n) && n >= 1 && n <= 31 ? null : MSG.dia
}

export function erroParcelas(texto: string): string | null {
  if (!texto.trim()) return null
  const n = Number(texto)
  return Number.isInteger(n) && n >= LIMITES.parcelasMinimas && n <= LIMITES.parcelasMaximas ? null : MSG.parcelas
}

export function erroEmail(texto: string): string | null {
  if (!texto) return null
  const s = texto.trim()
  return s.length <= LIMITES.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? null : MSG.email
}

export function erroCodigo(texto: string): string | null {
  if (!texto) return null
  return /^\d{6}$/.test(texto) ? null : MSG.codigo
}

/** Arquivo de extrato: só .ofx e até 5 MB (o conteúdo o servidor confere). */
export function erroArquivoOfx(arquivo: { name: string; size: number }): string | null {
  if (!arquivo.name.toLowerCase().endsWith('.ofx')) return MSG.ofxExtensao
  if (arquivo.size > LIMITES.ofxBytes) return MSG.ofxTamanho
  return null
}

/** Dica de contagem quando faltam poucos caracteres (o campo já não deixa passar do limite). */
export function contagem(texto: string, max: number): string | undefined {
  return texto.length >= max - 20 ? `${texto.length} de ${max} caracteres` : undefined
}

/** Algum erro no formulário? (para não enviar) */
export function temErro(erros: Record<string, string | null | undefined>): boolean {
  return Object.values(erros).some(Boolean)
}
