import { useEffect, useRef, useState } from 'react'

import { useApiMutation, useBancoAtivo, useBotInfo } from '../api/hooks'
import type { VinculoBot } from '../api/types'
import { IconBot, IconCheck, IconCopy, IconLink, IconSend } from '../components/icons'
import { Button, ButtonLink, Card, ConfirmDialog, ErrorState, PageHeader, Skeleton, useToastSeHouver } from '../components/ui'

const COMANDOS: [string, string][] = [
  ['/gasto 25,90 Mercado feira', 'registra uma despesa (use @conta para outra conta)'],
  ['/entrada 3000 Salário', 'registra uma receita'],
  ['/parcelado 1200 10x Eletrônicos fone', 'compra parcelada no cartão'],
  ['/desfazer', 'apaga o último lançamento feito pelo bot'],
  ['/resumo [mês]', 'entradas, saídas e destaque do mês'],
  ['/fatura [@cartão]', 'faturas dos cartões'],
  ['/assinaturas', 'assinaturas ativas e próximas cobranças'],
  ['/sincronizar', 'busca os lançamentos dos bancos conectados'],
  ['/contas', 'contas e saldo atual'],
  ['/add_conta Wise EUR', 'cria uma conta'],
  ['/categorias', 'lista as categorias'],
  ['/add_categoria Pets despesa', 'cria uma categoria'],
]

/** O bot do Telegram: lançar pelo celular sem abrir o app. */
export function BotPage() {
  const [codigo, setCodigo] = useState<VinculoBot | null>(null)
  const bot = useBotInfo(codigo !== null)
  // /sincronizar só faz sentido com a conexão com bancos ligada (instalação local)
  const bancoAtivo = useBancoAtivo() === true
  const comandos = bancoAtivo ? COMANDOS : COMANDOS.filter(([cmd]) => cmd !== '/sincronizar')
  const link = bot.data?.link

  useEffect(() => {
    if (bot.data && !link && import.meta.env.DEV) {
      console.info('[cofrinho] Botão "Abrir no Telegram" escondido: preencha TELEGRAM_BOT_USERNAME no .env do servidor.')
    }
  }, [bot.data, link])

  return (
    <>
      <PageHeader
        title="Bot"
        subtitle="Lance gastos pelo Telegram sem abrir o app. É só mandar a mensagem."
        actions={
          bot.isPending ? (
            <Skeleton className="h-11 w-48 rounded-full" />
          ) : link ? (
            <ButtonLink variant={bot.data?.vinculado ? 'primary' : 'secondary'} icon={IconSend} href={link} target="_blank" rel="noopener noreferrer">
              Abrir no Telegram
              <span className="sr-only"> (abre em outra janela)</span>
            </ButtonLink>
          ) : null
        }
      />
      {!bot.isPending && !link && (
        <p role="status" className="rounded-control bg-fill px-4 py-3 text-body text-text-muted">
          O bot ainda não está ligado neste servidor. Os comandos abaixo valem assim que ele estiver.
        </p>
      )}
      {bot.data && <Vinculo vinculado={bot.data.vinculado} codigo={codigo} setCodigo={setCodigo} />}
      <Card
        title={
          <span className="flex items-center gap-2">
            <IconBot className="size-5 text-text-muted" /> Comandos
          </span>
        }
      >
        <ul className="divide-y divide-border">
          {comandos.map(([cmd, desc]) => (
            <li key={cmd} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-4">
                <code className="shrink-0 text-body font-semibold text-text sm:w-72">{cmd}</code>
                <span className="text-body text-text-muted">{desc}</span>
              </div>
              <CopyButton texto={cmd} />
            </li>
          ))}
        </ul>
      </Card>
    </>
  )
}

/**
 * Liga o chat do Telegram a esta conta: o app mostra um código de 6 dígitos e a pessoa
 * manda "/vincular 123456" ao bot (ou abre o link, que já leva o código). Enquanto o
 * código está na tela, a página confere a cada 3 s se o vínculo aconteceu.
 */
function Vinculo({
  vinculado,
  codigo,
  setCodigo,
}: {
  vinculado: boolean
  codigo: VinculoBot | null
  setCodigo: (c: VinculoBot | null) => void
}) {
  const toast = useToastSeHouver()
  const [confirmando, setConfirmando] = useState(false)
  const gerar = useApiMutation<void, VinculoBot>('POST', () => '/bot/vinculo')
  const desvincular = useApiMutation<void>('DELETE', () => '/bot/vinculo', {
    salvo: 'Este app não está mais ligado ao Telegram.',
  })

  // o /vincular chegou: some o código e avisa
  useEffect(() => {
    if (vinculado && codigo) {
      setCodigo(null)
      toast?.({ title: 'Telegram vinculado', description: 'Pode mandar os comandos pelo bot.', tone: 'success' })
    }
  }, [vinculado, codigo, setCodigo, toast])

  // o código vence em 10 minutos
  useEffect(() => {
    if (!codigo) return
    const ms = Date.parse(codigo.expiraEm) - Date.now()
    const id = window.setTimeout(() => setCodigo(null), Math.max(0, ms))
    return () => window.clearTimeout(id)
  }, [codigo, setCodigo])

  if (vinculado) {
    return (
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-body font-semibold">
            <IconCheck className="size-5 text-positive" /> O seu Telegram está ligado a esta conta.
          </p>
          <Button variant="danger-quiet" onClick={() => setConfirmando(true)}>
            Desvincular
          </Button>
        </div>
        <ConfirmDialog
          open={confirmando}
          title="Desvincular o Telegram?"
          confirmLabel="Desvincular"
          pending={desvincular.isPending}
          error={desvincular.error}
          onClose={() => {
            setConfirmando(false)
            desvincular.reset()
          }}
          onConfirm={() => desvincular.mutate(undefined, { onSuccess: () => setConfirmando(false) })}
        >
          O bot para de responder com os seus dados. Dá para vincular de novo quando quiser.
        </ConfirmDialog>
      </Card>
    )
  }

  const comando = codigo ? `/vincular ${codigo.codigo}` : ''
  const vence = codigo ? new Date(codigo.expiraEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <IconLink className="size-5 text-text-muted" /> Vincular ao Telegram
        </span>
      }
      subtitle="Para o bot saber que é você, ligue o seu chat a esta conta. Leva um minuto."
    >
      {!codigo ? (
        <div className="space-y-3">
          {gerar.error ? <ErrorState error={gerar.error} /> : null}
          <Button variant="primary" loading={gerar.isPending} onClick={() => gerar.mutate(undefined, { onSuccess: setCodigo })}>
            Vincular
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-body text-text-muted">Mande esta mensagem para o bot.</p>
          <div className="flex items-center gap-3 rounded-control bg-fill px-4 py-3">
            <code className="min-w-0 flex-1 text-h2 font-semibold tracking-wide text-brand-text tabular-nums">{comando}</code>
            <CopyButton texto={comando} />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {codigo.link && (
              <ButtonLink variant="primary" icon={IconSend} href={codigo.link} target="_blank" rel="noopener noreferrer">
                Abrir no Telegram e vincular
                <span className="sr-only"> (abre em outra janela)</span>
              </ButtonLink>
            )}
            <p className="text-caption text-text-muted" role="status">
              Vale até {vence}. Esperando a mensagem chegar…
            </p>
          </div>
        </div>
      )}
    </Card>
  )
}

/** Copia o comando; o botão vira "Copiado" por 2 s e o leitor de tela ouve o mesmo. */
export function CopyButton({ texto }: { texto: string }) {
  const [estado, setEstado] = useState<'parado' | 'copiado' | 'falhou'>('parado')
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto)
      setEstado('copiado')
    } catch {
      setEstado('falhou')
    }
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setEstado('parado'), 2000)
  }

  const copiado = estado === 'copiado'
  return (
    <>
      <button
        type="button"
        onClick={() => void copiar()}
        aria-label={copiado ? `Copiado: ${texto}` : `Copiar ${texto}`}
        className={`hit-44 inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-caption font-semibold transition-colors duration-fast ${
          copiado ? 'border-transparent bg-positive-soft text-positive' : 'border-border text-text-muted hover:bg-fill hover:text-text'
        }`}
      >
        {copiado ? <IconCheck className="size-4" /> : <IconCopy className="size-4" />}
        <span className="max-sm:sr-only">{copiado ? 'Copiado' : 'Copiar'}</span>
      </button>
      <span className="sr-only" aria-live="polite">
        {copiado ? 'Copiado' : estado === 'falhou' ? 'Não deu para copiar. Selecione o texto e copie à mão.' : ''}
      </span>
    </>
  )
}
