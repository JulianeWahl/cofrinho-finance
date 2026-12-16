import { describe, expect, it } from 'vitest'

import type { ConexaoBancaria, OpenFinanceStatus } from '../api/types'
import { haQuanto, syncStatus } from './sync'

const agora = new Date('2026-12-15T12:00:00Z')

function conexao(p: Partial<ConexaoBancaria>): ConexaoBancaria {
  return { id: 1, itemId: 'item-1', banco: 'Nubank', status: 'UPDATED', erro: null, ultimaSync: null, contas: [], ...p }
}
const status = (conexoes: ConexaoBancaria[], configurado = true): OpenFinanceStatus => ({
  configurado,
  includeSandbox: false,
  conexoes,
})

describe('status de sincronização (sempre com texto)', () => {
  it('sem banco conectado', () => {
    expect(syncStatus(undefined, false, agora).state).toBe('none')
    expect(syncStatus(status([], true), false, agora).label).toBe('Nenhum banco conectado')
  })

  it('em dia, com o tempo desde a última sincronização', () => {
    const s = syncStatus(status([conexao({ ultimaSync: '2026-12-15T10:00:00Z' })]), false, agora)
    expect(s).toEqual({ state: 'ok', label: 'Sincronizado há 2 h' })
  })

  it('sincronizando quando há uma em andamento', () => {
    expect(syncStatus(status([conexao({})]), true, agora).state).toBe('syncing')
    expect(syncStatus(status([conexao({ status: 'UPDATING' })]), false, agora).label).toBe('Sincronizando…')
  })

  it('erro diz qual banco e o que fazer', () => {
    const s = syncStatus(status([conexao({ banco: 'Inter', status: 'LOGIN_ERROR' })]), false, agora)
    expect(s.state).toBe('error')
    expect(s.label).toBe('Inter: precisa reconectar')
    expect(s.detail).toMatch(/Entre de novo/)
  })

  it('tempo relativo curto', () => {
    expect(haQuanto('2026-12-15T11:59:40Z', agora)).toBe('agora há pouco')
    expect(haQuanto('2026-12-15T11:55:00Z', agora)).toBe('há 5 min')
    expect(haQuanto('2026-12-14T12:00:00Z', agora)).toBe('ontem')
  })
})
