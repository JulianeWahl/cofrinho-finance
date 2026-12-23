import { useMemo, useState } from 'react'

import { useAdminUsuarios } from '../../api/hooks'
import type { StatusUsuario, UsuarioAdmin } from '../../api/types'
import { Avatar } from '../../components/Avatar'
import { IconSearch } from '../../components/icons'
import { Badge, Button, Card, ConfirmDialog, ErrorState, Skeleton, TextInput } from '../../components/ui'
import { dia } from './quando'
import { useAcaoAdmin } from './reautenticar'

const STATUS: Record<StatusUsuario, { rotulo: string; tom: 'positive' | 'warning' | 'neutral' }> = {
  ATIVO: { rotulo: 'Ativa', tom: 'positive' },
  PENDENTE: { rotulo: 'E-mail não confirmado', tom: 'warning' },
  DESATIVADO: { rotulo: 'Desativada', tom: 'neutral' },
}

export function Usuarios() {
  const usuarios = useAdminUsuarios()
  const [busca, setBusca] = useState('')
  const [desativando, setDesativando] = useState<UsuarioAdmin | null>(null)
  const desativar = useAcaoAdmin<{ id: number; nome: string }>('POST', (b) => `/admin/usuarios/${b.id}/desativar`, {
    salvo: (_, b) => `A conta de ${b.nome} foi desativada.`,
  })
  const reativar = useAcaoAdmin<{ id: number; nome: string }>('POST', (b) => `/admin/usuarios/${b.id}/reativar`, {
    salvo: (_, b) => `A conta de ${b.nome} voltou a entrar.`,
  })
  const reenviar = useAcaoAdmin<{ id: number; email: string }>('POST', (b) => `/admin/usuarios/${b.id}/reenviar-codigo`, {
    salvo: (_, b) => `Código novo enviado para ${b.email}.`,
  })

  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase()
    const todos = usuarios.data ?? []
    return q ? todos.filter((u) => u.nome.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) : todos
  }, [usuarios.data, busca])

  const erro = desativar.error ?? reativar.error ?? reenviar.error

  return (
    <Card
      title="Usuários"
      subtitle="Quem tem conta neste cofrinho. Daqui não dá para ver nenhum dado financeiro de ninguém."
    >
      <div className="mb-4 max-w-sm">
        <label className="relative block">
          <span className="sr-only">Buscar por nome ou e-mail</span>
          <IconSearch className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-subtle" />
          <TextInput className="pl-9" placeholder="Buscar por nome ou e-mail" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </label>
      </div>
      {erro ? <ErrorState error={erro} /> : null}
      {usuarios.isPending ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="block h-14 w-full rounded-control" />
          ))}
        </div>
      ) : usuarios.error ? (
        <ErrorState error={usuarios.error} />
      ) : lista.length === 0 ? (
        <p className="text-body text-text-muted">Ninguém com esse nome ou e-mail.</p>
      ) : (
        <ul className="divide-y divide-border">
          {lista.map((u) => {
            return (
              <li key={u.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0">
                <Avatar nome={u.nome} avatar={u.avatar} />
                <span className="min-w-0 flex-1 basis-48">
                  <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="truncate text-body font-semibold">{u.nome}</span>
                    {u.papel === 'ADMIN' && <Badge tone="brand">Admin</Badge>}
                    <Badge tone={STATUS[u.status].tom}>{STATUS[u.status].rotulo}</Badge>
                  </span>
                  <span className="block truncate text-caption text-text-muted">{u.email}</span>
                </span>
                <dl className="grid grid-cols-3 gap-x-4 text-caption sm:w-96">
                  <div>
                    <dt className="text-text-subtle">Cadastro</dt>
                    <dd className="tabular-nums">{dia(u.cadastroEm)}</dd>
                  </div>
                  <div>
                    <dt className="text-text-subtle">Último acesso</dt>
                    <dd className="tabular-nums">{u.ultimoAcesso ? dia(u.ultimoAcesso) : 'Ainda não'}</dd>
                  </div>
                  <div>
                    <dt className="text-text-subtle">Entrou com</dt>
                    <dd>{u.metodo === 'GOOGLE' ? 'Google' : 'E-mail'}</dd>
                  </div>
                </dl>
                <span className="flex gap-1 sm:w-44 sm:justify-end">
                  {u.status === 'PENDENTE' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={reenviar.isPending && reenviar.variables?.id === u.id}
                      onClick={() => reenviar.executar({ id: u.id, email: u.email })}
                    >
                      Reenviar código
                    </Button>
                  )}
                  {u.status === 'DESATIVADO' ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={reativar.isPending && reativar.variables?.id === u.id}
                      onClick={() => reativar.executar({ id: u.id, nome: u.nome })}
                    >
                      Reativar
                    </Button>
                  ) : u.papel !== 'ADMIN' ? (
                    <Button variant="danger-quiet" size="sm" onClick={() => setDesativando(u)} aria-label={`Desativar a conta de ${u.nome}`}>
                      Desativar
                    </Button>
                  ) : null}
                </span>
              </li>
            )
          })}
        </ul>
      )}

      <ConfirmDialog
        open={desativando !== null}
        title={`Desativar a conta de ${desativando?.nome ?? ''}?`}
        confirmLabel="Desativar"
        pending={desativar.isPending}
        error={null}
        onClose={() => setDesativando(null)}
        onConfirm={() => {
          if (desativando) desativar.executar({ id: desativando.id, nome: desativando.nome }, () => setDesativando(null))
          // se pedir a senha de novo, o diálogo de confirmação fica por baixo
        }}
      >
        A pessoa sai de todos os aparelhos e não consegue mais entrar, nem pelo Google nem pelo bot. Os dados dela
        continuam guardados e voltam se você reativar.
      </ConfirmDialog>
      {desativar.dialogo}
      {reativar.dialogo}
      {reenviar.dialogo}
    </Card>
  )
}
