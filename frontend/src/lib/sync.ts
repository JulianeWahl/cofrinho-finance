import { useIsMutating } from '@tanstack/react-query'

import { SYNC_KEY, useOpenFinance } from '../api/hooks'
import type { OpenFinanceStatus } from '../api/types'

export type SyncState = 'none' | 'ok' | 'syncing' | 'error'

export interface SyncStatus {
  state: SyncState
  /** Texto curto (sempre presente: a cor nunca vem sozinha). */
  label: string
  /** Detalhe opcional (qual banco deu erro, por exemplo). */
  detail?: string
}

const relativo = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' })

/** "agora há pouco", "há 5 min", "há 2 h", "ontem", "há 3 dias". */
export function haQuanto(iso: string, agora: Date = new Date()): string {
  const min = Math.round((agora.getTime() - new Date(iso).getTime()) / 60_000)
  if (min < 1) return 'agora há pouco'
  if (min < 60) return relativo.format(-min, 'minute').replace('minutos', 'min').replace('minuto', 'min')
  const h = Math.round(min / 60)
  if (h < 24) return relativo.format(-h, 'hour').replace('horas', 'h').replace('hora', 'h')
  return relativo.format(-Math.round(h / 24), 'day')
}

/** Resume o estado das conexões com bancos em uma frase. */
export function syncStatus(of: OpenFinanceStatus | undefined, rodando: boolean, agora: Date = new Date()): SyncStatus {
  const conexoes = of?.configurado ? of.conexoes : []
  if (conexoes.length === 0) return { state: 'none', label: 'Nenhum banco conectado' }
  if (rodando || conexoes.some((c) => c.status === 'UPDATING')) return { state: 'syncing', label: 'Sincronizando…' }

  const comErro = conexoes.filter((c) => c.erro || c.status === 'LOGIN_ERROR' || c.status === 'WAITING_USER_INPUT')
  if (comErro.length > 0) {
    return {
      state: 'error',
      label: comErro.length === 1 ? `${comErro[0].banco}: precisa reconectar` : `${comErro.length} bancos precisam reconectar`,
      detail: comErro[0].erro ?? 'Entre de novo no banco para continuar recebendo os lançamentos.',
    }
  }

  const ultimas = conexoes.map((c) => c.ultimaSync).filter((d): d is string => d !== null).sort()
  const ultima = ultimas[0]
  return { state: 'ok', label: ultima ? `Sincronizado ${haQuanto(ultima, agora)}` : 'Aguardando a primeira sincronização' }
}

export function useSyncStatus(): SyncStatus {
  const of = useOpenFinance()
  const rodando = useIsMutating({ mutationKey: SYNC_KEY }) > 0
  return syncStatus(of.data, rodando)
}
