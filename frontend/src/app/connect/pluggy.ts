/** Versão do widget indicada na documentação da Pluggy. */
const PLUGGY_CONNECT_URL = 'https://cdn.pluggy.ai/pluggy-connect/v2.3.1/pluggy-connect.js'

export interface PluggyConnectOptions {
  connectToken: string
  includeSandbox?: boolean
  updateItem?: string
  onSuccess?: (data: { item: { id: string } }) => void
  onError?: (error: { message: string }) => void
  onClose?: () => void
}

declare global {
  interface Window {
    PluggyConnect?: new (options: PluggyConnectOptions) => { init: () => void }
  }
}

let carregando: Promise<void> | null = null

/** Carrega o script do widget só quando alguém vai conectar um banco. */
export function carregarWidget(): Promise<void> {
  if (window.PluggyConnect) return Promise.resolve()
  carregando ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script')
    s.src = PLUGGY_CONNECT_URL
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => {
      carregando = null
      reject(new Error('Não consegui carregar a janela da Pluggy. Verifique a internet e tente de novo.'))
    }
    document.head.appendChild(s)
  })
  return carregando
}
