import { useAdminRegistro } from '../../api/hooks'
import type { AcaoAdmin } from '../../api/types'
import { Card, ErrorState, Skeleton } from '../../components/ui'
import { quando } from './quando'

const ACAO: Record<AcaoAdmin, string> = {
  CONVITE_CRIADO: 'Gerou um convite',
  CONVITE_REVOGADO: 'Cancelou um convite',
  MODO_CADASTRO: 'Mudou o cadastro',
  USUARIO_DESATIVADO: 'Desativou uma conta',
  USUARIO_REATIVADO: 'Reativou uma conta',
  CODIGO_REENVIADO: 'Reenviou o código de confirmação',
}

const MODO: Record<string, string> = { ABERTO: 'aberto', CONVITE: 'só com convite', FECHADO: 'fechado' }

/** "CONVITE para FECHADO" → "de só com convite para fechado" */
function detalhe(acao: AcaoAdmin, d: string | null): string | null {
  if (!d) return null
  if (acao === 'MODO_CADASTRO') {
    const [de, para] = d.split(' para ')
    return `de ${MODO[de] ?? de} para ${MODO[para] ?? para}`
  }
  return d
}

/** Quem fez o quê e quando. Só leitura: nenhuma linha pode ser mudada ou apagada. */
export function Registro() {
  const registro = useAdminRegistro()
  return (
    <Card title="Registro" subtitle="Tudo o que foi feito no Admin, do mais novo para o mais antigo. Ninguém apaga nem muda uma linha.">
      {registro.isPending ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="block h-10 w-full rounded-control" />
          ))}
        </div>
      ) : registro.error ? (
        <ErrorState error={registro.error} />
      ) : registro.data.length === 0 ? (
        <p className="text-body text-text-muted">Nada por aqui ainda.</p>
      ) : (
        <ol className="divide-y divide-border">
          {registro.data.map((l) => {
            const extra = detalhe(l.acao, l.detalhe)
            return (
              <li key={l.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-3 first:pt-0 last:pb-0">
                <span className="min-w-0 flex-1 basis-64">
                  <span className="text-body">
                    <span className="font-semibold">{l.admin}</span> {ACAO[l.acao].toLowerCase()}
                    {l.alvo ? <span className="text-text-muted">: {l.alvo}</span> : null}
                  </span>
                  {extra ? <span className="block text-caption text-text-muted">{extra}</span> : null}
                </span>
                <time dateTime={l.em} className="text-caption text-text-subtle tabular-nums">
                  {quando(l.em)}
                </time>
              </li>
            )
          })}
        </ol>
      )}
    </Card>
  )
}
