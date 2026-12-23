/** Primeiro nome com inicial maiúscula ("juliane wahl" vira "Juliane"). */
export function primeiroNome(nome: string | undefined): string | undefined {
  const n = nome?.trim().split(/\s+/)[0]
  return n ? n.charAt(0).toLocaleUpperCase('pt-BR') + n.slice(1) : undefined
}
