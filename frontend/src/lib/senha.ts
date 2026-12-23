/**
 * Medidor de força da senha, feito aqui (sem biblioteca). As regras que barram são as
 * mesmas do servidor (Senhas.java): de 8 a 64 caracteres, no máximo 72 bytes e nada
 * óbvio. O resto (tamanho e variedade) só ajuda a escolher uma senha melhor.
 */

export const SENHA_MINIMA = 8
export const SENHA_MAXIMA = 64
const MAXIMO_BYTES = 72

/** Mesma lista do servidor (minúsculas). */
export const SENHAS_COMUNS = new Set([
  '12345678', '123456789', '1234567890', '12341234', '11111111', '00000000', '88888888',
  '87654321', '12121212', '11223344', '123123123', 'password', 'password1', 'password123',
  'senha123', 'senha1234', 'senhasenha', 'qwertyui', 'qwerty123', 'qwertyuiop', 'asdfghjk',
  'abcd1234', 'abc12345', '1q2w3e4r', '1qaz2wsx', 'zaq12wsx', 'iloveyou', 'sunshine',
  'princess', 'football', 'baseball', 'superman', 'starwars', 'whatever', 'trustno1',
  'dragon123', 'welcome1', 'letmein1', 'admin123', 'administrador', 'mudar123',
  'brasil123', 'flamengo', 'corinthians', 'palmeiras', 'saopaulo', 'gremio123',
  'cofrinho', 'cofrinho123', 'dinheiro', 'dinheiro123', 'minhasenha', 'teamo123',
  'deusefiel', 'jesus123', 'familia123', 'amor1234', 'estrela1', 'computador',
])

export type NivelSenha = 0 | 1 | 2 | 3 | 4

export interface ForcaSenha {
  /** 0 = vazia, 1 = não aceita, 2 = razoável, 3 = boa, 4 = forte */
  nivel: NivelSenha
  rotulo: string
  /** o servidor vai aceitar */
  aceita: boolean
  /** o que falta, em uma frase (ou null) */
  dica: string | null
}

export function medirSenha(senha: string, email = ''): ForcaSenha {
  if (!senha) return { nivel: 0, rotulo: '', aceita: false, dica: null }

  const s = senha.toLowerCase()
  const e = email.trim().toLowerCase()
  const usuario = e.includes('@') ? e.slice(0, e.indexOf('@')) : e
  if (senha.length < SENHA_MINIMA) {
    const faltam = SENHA_MINIMA - senha.length
    return { nivel: 1, rotulo: 'Curta demais', aceita: false, dica: faltam === 1 ? 'Falta 1 caractere.' : `Faltam ${faltam} caracteres.` }
  }
  if (senha.length > SENHA_MAXIMA) {
    return { nivel: 1, rotulo: 'Longa demais', aceita: false, dica: `A senha pode ter até ${SENHA_MAXIMA} caracteres.` }
  }
  if (new TextEncoder().encode(senha).length > MAXIMO_BYTES) {
    return { nivel: 1, rotulo: 'Longa demais', aceita: false, dica: 'O máximo é 72 letras sem acento.' }
  }
  const obvia =
    SENHAS_COMUNS.has(s) || new Set(s).size <= 2 || s === e || (usuario.length >= 4 && s.includes(usuario))
  if (obvia) return { nivel: 1, rotulo: 'Fácil de adivinhar', aceita: false, dica: 'Evite senhas comuns e o seu e-mail.' }

  const tipos = [/[a-zà-ú]/, /[A-ZÀ-Ú]/, /\d/, /[^\p{L}\d\s]/u, /\s/].filter((r) => r.test(senha)).length
  let pontos = senha.length >= 16 ? 3 : senha.length >= 12 ? 2 : 1
  if (tipos >= 3) pontos++
  if (new Set(s).size < senha.length / 2) pontos--

  if (pontos >= 3) return { nivel: 4, rotulo: 'Forte', aceita: true, dica: null }
  if (pontos === 2) return { nivel: 3, rotulo: 'Boa', aceita: true, dica: 'Mais comprida fica ainda melhor.' }
  return {
    nivel: 2,
    rotulo: 'Razoável',
    aceita: true,
    dica: 'Dica: uma frase com espaços, como "meu gato ama sardinha", é forte e fácil de lembrar.',
  }
}
