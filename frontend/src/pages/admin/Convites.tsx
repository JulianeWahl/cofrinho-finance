import { useState } from 'react'

import { erroDoCampo } from '../../api/client'
import { useAdminCadastro, useConvites } from '../../api/hooks'
import type { ConviteCriado, ModoCadastro, SituacaoConvite } from '../../api/types'
import { IconPlus } from '../../components/icons'
import { Badge, Button, Card, ErrorState, Field, PageHeader, Segmented, Skeleton, TextInput } from '../../components/ui'
import { erroEmail, LIMITES } from '../../lib/limites'
import { CopyButton } from '../BotPage'
import { quando } from './quando'
import { useAcaoAdmin } from './reautenticar'

const MODOS: { value: ModoCadastro; label: string }[] = [
  { value: 'ABERTO', label: 'Aberto' },
  { value: 'CONVITE', label: 'Só com convite' },
  { value: 'FECHADO', label: 'Fechado' },
]

const EXPLICA: Record<ModoCadastro, string> = {
  ABERTO: 'Qualquer pessoa cria uma conta pela tela de login.',
  CONVITE: 'Só cria conta quem tiver um link de convite.',
  FECHADO: 'Ninguém novo entra. Quem já tem conta continua entrando.',
}

export function ConvitesECadastro() {
  return (
    <>
      <ModoDoCadastro />
      <Convites />
    </>
  )
}

function ModoDoCadastro() {
  const cadastro = useAdminCadastro()
  const mudar = useAcaoAdmin<{ modo: ModoCadastro }>('PUT', () => '/admin/cadastro', {
    salvo: (_, b) => `Cadastro agora: ${MODOS.find((m) => m.value === b.modo)?.label.toLowerCase()}.`,
  })

  return (
    <Card title="Cadastro" subtitle="Quem pode criar conta neste cofrinho.">
      {cadastro.isPending ? (
        <Skeleton className="block h-11 w-80 max-w-full rounded-full" />
      ) : cadastro.error ? (
        <ErrorState error={cadastro.error} />
      ) : (
        <div className="space-y-3">
          <Segmented
            label="Modo do cadastro"
            value={mudar.isPending && mudar.variables ? mudar.variables.modo : cadastro.data.modo}
            options={MODOS}
            onChange={(modo) => {
              if (modo !== cadastro.data.modo) mudar.executar({ modo })
            }}
          />
          <p className="text-body text-text-muted">{EXPLICA[cadastro.data.modo]}</p>
          <p className="text-caption text-text-subtle">
            O CADASTRO do .env ({MODOS.find((m) => m.value === cadastro.data.padrao)?.label.toLowerCase()}) só vale até
            alguém escolher aqui.
          </p>
          {mudar.error ? <ErrorState error={mudar.error} /> : null}
        </div>
      )}
      {mudar.dialogo}
    </Card>
  )
}

const SITUACAO: Record<SituacaoConvite, { rotulo: string; tom: 'brand' | 'positive' | 'neutral' }> = {
  PENDENTE: { rotulo: 'Esperando', tom: 'brand' },
  USADO: { rotulo: 'Usado', tom: 'positive' },
  VENCIDO: { rotulo: 'Vencido', tom: 'neutral' },
}

function Convites() {
  const convites = useConvites(true)
  const [email, setEmail] = useState('')
  const [criado, setCriado] = useState<ConviteCriado | null>(null)
  const gerar = useAcaoAdmin<{ email: string | null }, ConviteCriado>('POST', () => '/admin/convites', {
    salvo: (r) => (r.email ? `Convite para ${r.email} criado.` : 'Convite criado.'),
  })
  const cancelar = useAcaoAdmin<{ id: number }>('DELETE', (b) => `/admin/convites/${b.id}`, {
    salvo: 'Convite cancelado.',
  })

  return (
    <>
      <PageHeader
        as="h2"
        title="Convites"
        subtitle="Quem recebe o link cria uma conta neste cofrinho, com dados só dela. Cada link vale 7 dias e uma vez."
      />
      <Card>
        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault()
            if (erroEmail(email)) return
            gerar.executar({ email: email.trim() || null }, (r) => {
              setCriado(r)
              setEmail('')
            })
          }}
        >
          <div className="min-w-0 flex-1">
            <Field
              label="E-mail de quem vai receber (opcional)"
              hint="Com e-mail, o link só serve para ele."
              error={erroEmail(email) ?? erroDoCampo(gerar.error, 'email')}
            >
              <TextInput
                type="email"
                maxLength={LIMITES.email}
                aria-invalid={!!erroEmail(email)}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
          </div>
          <Button type="submit" variant="primary" icon={IconPlus} loading={gerar.isPending} className="sm:mb-6">
            Gerar convite
          </Button>
        </form>
        {gerar.error ? <ErrorState error={gerar.error} /> : null}
        {criado && (
          <div className="mt-4 space-y-2 rounded-control bg-fill p-4">
            <p className="text-body font-semibold">Link do convite</p>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate text-body text-brand-text">{criado.link}</code>
              <CopyButton texto={criado.link} />
            </div>
            <p className="text-caption text-text-muted">
              Mande por onde preferir. Vale até {quando(criado.expiraEm)}. Ele não aparece de novo depois que você sair daqui.
            </p>
          </div>
        )}
        {gerar.dialogo}
      </Card>

      <Card title="Convites gerados">
        {convites.isPending ? (
          <p className="text-body text-text-muted">Carregando…</p>
        ) : convites.error ? (
          <ErrorState error={convites.error} />
        ) : convites.data.length === 0 ? (
          <p className="text-body text-text-muted">Nenhum convite ainda.</p>
        ) : (
          <ul className="divide-y divide-border">
            {convites.data.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 first:pt-0 last:pb-0">
                <span className="min-w-0 flex-1 basis-48">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-body font-semibold">{c.email ?? 'Qualquer e-mail'}</span>
                    <Badge tone={SITUACAO[c.situacao].tom}>{SITUACAO[c.situacao].rotulo}</Badge>
                  </span>
                  <span className="block truncate text-caption text-text-muted">
                    {c.situacao === 'USADO' && c.usadoEm
                      ? `${c.usadoPor ?? 'Conta apagada'} entrou em ${quando(c.usadoEm)}`
                      : c.situacao === 'PENDENTE'
                        ? `Vale até ${quando(c.expiraEm)}`
                        : `Venceu em ${quando(c.expiraEm)}`}
                  </span>
                </span>
                {c.situacao !== 'USADO' && (
                  <Button
                    variant="danger-quiet"
                    size="sm"
                    loading={cancelar.isPending && cancelar.variables?.id === c.id}
                    onClick={() => cancelar.executar({ id: c.id })}
                  >
                    {c.situacao === 'PENDENTE' ? 'Cancelar' : 'Apagar'}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {cancelar.error ? <ErrorState error={cancelar.error} /> : null}
        {cancelar.dialogo}
      </Card>
    </>
  )
}
