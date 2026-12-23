// Cliente HTTP mínimo: injeta o JWT, converte erros RFC 9457 e derruba a sessão em 401.

const TOKEN_KEY = 'cf.token'

type Listener = () => void
const listeners = new Set<Listener>()

function readToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

let token: string | null = readToken()

export const tokenStore = {
  get: () => token,
  set(value: string | null) {
    token = value
    try {
      if (value) localStorage.setItem(TOKEN_KEY, value)
      else localStorage.removeItem(TOKEN_KEY)
    } catch {
      /* armazenamento indisponível: sessão só em memória */
    }
    listeners.forEach((l) => l())
  },
  subscribe(l: Listener) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
}

export class ApiError extends Error {
  readonly status: number
  /** "codigo" do problema, quando o servidor manda (ex.: EMAIL_NAO_CONFIRMADO) */
  readonly codigo: string | undefined
  /** mensagem de cada campo recusado na validação (400), ex.: { descricao: 'Use até 140 caracteres.' } */
  readonly campos: Record<string, string>

  constructor(status: number, message: string, codigo?: string, campos: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.codigo = codigo
    this.campos = campos
  }
}

/** Mensagem do servidor para um campo, para mostrar ao lado dele. */
export function erroDoCampo(erro: unknown, campo: string): string | undefined {
  return erro instanceof ApiError ? erro.campos[campo] : undefined
}

export type Params = Record<string, string | number | null | undefined>

export function buildQuery(params?: Params): string {
  if (!params) return ''
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') q.set(k, String(v))
  }
  const s = q.toString()
  return s ? `?${s}` : ''
}

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; params?: Params; auth?: boolean } = {},
): Promise<T> {
  const { method = 'GET', body, params, auth = true } = options
  const headers: Record<string, string> = { Accept: 'application/json' }
  // arquivo (FormData): o navegador põe o Content-Type multipart com o boundary
  const form = body instanceof FormData
  if (body !== undefined && !form) headers['Content-Type'] = 'application/json'
  if (auth && token) headers.Authorization = `Bearer ${token}`

  let res: Response
  try {
    res = await fetch(`/api${path}${buildQuery(params)}`, {
      method,
      headers,
      body: body === undefined ? undefined : form ? body : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'Não foi possível conectar ao servidor.')
  }

  if (res.status === 401 && auth) {
    tokenStore.set(null) // token expirado/inválido: volta para o login
  }
  if (!res.ok) {
    let message = `Erro ${res.status}`
    let codigo: string | undefined
    let campos: Record<string, string> = {}
    try {
      const problem = await res.json()
      if (problem?.detail) message = problem.detail
      if (typeof problem?.codigo === 'string') codigo = problem.codigo
      if (problem?.errors && typeof problem.errors === 'object') {
        campos = Object.fromEntries(
          Object.entries(problem.errors as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === 'string'),
        )
        // "Dados inválidos." diz pouco: mostra o que o servidor recusou
        const mensagens = [...new Set(Object.values(campos))]
        if (mensagens.length) message = mensagens.join(' ')
      }
    } catch {
      /* corpo vazio */
    }
    throw new ApiError(res.status, message, codigo, campos)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}
