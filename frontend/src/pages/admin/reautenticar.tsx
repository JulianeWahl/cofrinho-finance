import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { api, ApiError } from '../../api/client'
import { useApiMutation, useMe } from '../../api/hooks'
import type { ModoCadastro } from '../../api/types'
import { BotaoGoogle, Ou } from '../../components/auth/BotaoGoogle'
import { CampoSenha } from '../../components/auth/CampoSenha'
import { Dialog, DialogForm } from '../../components/ui'

/**
 * Ação do Admin que pode pedir "confirme que é você": se o servidor responde REAUTH
 * (login há mais de 15 minutos), abre o diálogo e, confirmada a senha ou o Google,
 * refaz a mesma ação sozinha.
 */
export function useAcaoAdmin<TBody, TResult = unknown>(
  method: string,
  path: (body: TBody) => string,
  opcoes: { salvo?: string | ((r: TResult, body: TBody) => string) } = {},
) {
  const m = useApiMutation<TBody, TResult>(method, path, opcoes)
  const [pendente, setPendente] = useState<{ body: TBody; depois?: (r: TResult) => void } | null>(null)

  const executar = (body: TBody, depois?: (r: TResult) => void) =>
    m.mutate(body, {
      onSuccess: (r) => depois?.(r),
      onError: (e) => {
        if (e instanceof ApiError && e.codigo === 'REAUTH') setPendente({ body, depois })
      },
    })

  const dialogo = (
    <Reautenticar
      aberto={pendente !== null}
      onFechar={() => setPendente(null)}
      onConfirmado={() => {
        const p = pendente
        setPendente(null)
        if (p) executar(p.body, p.depois)
      }}
    />
  )
  const reauth = m.error instanceof ApiError && m.error.codigo === 'REAUTH'
  return {
    executar,
    isPending: m.isPending,
    variables: m.variables,
    error: reauth ? null : m.error,
    dialogo,
  }
}

function Reautenticar({ aberto, onFechar, onConfirmado }: { aberto: boolean; onFechar: () => void; onConfirmado: () => void }) {
  const me = useMe(true)
  const google = useQuery({
    queryKey: ['modo-cadastro'],
    queryFn: () => api<{ modo: ModoCadastro; googleClientId: string | null }>('/auth/cadastro', { auth: false }),
    staleTime: Infinity,
    enabled: aberto,
  })
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<unknown>(null)
  const [enviando, setEnviando] = useState(false)

  const confirmar = async (corpo: { senha?: string; credencial?: string }) => {
    setEnviando(true)
    setErro(null)
    try {
      await api('/admin/reconfirmar', { method: 'POST', body: corpo })
      setSenha('')
      onConfirmado()
    } catch (e) {
      setErro(e)
    } finally {
      setEnviando(false)
    }
  }

  const fechar = () => {
    setSenha('')
    setErro(null)
    onFechar()
  }

  const temSenha = me.data?.temSenha ?? true
  const clientId = me.data?.google ? google.data?.googleClientId : null

  return (
    <Dialog
      open={aberto}
      title="Confirme que é você"
      description="Faz mais de 15 minutos que você entrou. Para mexer no Admin, confirme de novo."
      onClose={fechar}
    >
      {temSenha ? (
        <DialogForm
          submitLabel="Confirmar"
          pending={enviando}
          error={erro}
          onCancel={fechar}
          onSubmit={() => {
            if (senha) void confirmar({ senha })
          }}
        >
          <CampoSenha label="Sua senha" value={senha} onChange={setSenha} autoComplete="current-password" autoFocus />
        </DialogForm>
      ) : null}
      {clientId ? (
        <div className="mt-4 space-y-4">
          {temSenha && <Ou />}
          <BotaoGoogle clientId={clientId} texto="continue_with" aoConfirmar={(credencial) => confirmar({ credencial })} />
          {!temSenha && erro ? <p className="text-caption text-negative">{erro instanceof Error ? erro.message : 'Não confere.'}</p> : null}
        </div>
      ) : null}
    </Dialog>
  )
}
