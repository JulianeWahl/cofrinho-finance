import { useEffect, useRef, useState } from 'react'

import { useBotInfo } from '../api/hooks'
import { IconBot, IconCheck, IconCopy, IconSend } from '../components/icons'
import { ButtonLink, Card, PageHeader, Skeleton } from '../components/ui'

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
  const bot = useBotInfo()
  const link = bot.data?.link

  useEffect(() => {
    if (bot.data && !link && import.meta.env.DEV) {
      console.info('[cofrinho] Botão "Abrir no Telegram" escondido: preencha TELEGRAM_BOT_USERNAME no .env do servidor.')
    }
  }, [bot.data, link])

  return (
    <>
      <PageHeader
        title="Bot do Telegram"
        subtitle="Lance gastos pelo celular sem abrir o app. É só mandar a mensagem."
        actions={
          bot.isPending ? (
            <Skeleton className="h-11 w-48 rounded-full" />
          ) : link ? (
            <ButtonLink variant="primary" icon={IconSend} href={link} target="_blank" rel="noopener noreferrer">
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
      <Card
        title={
          <span className="flex items-center gap-2">
            <IconBot className="size-5 text-brand-text" /> Comandos
          </span>
        }
      >
        <ul className="divide-y divide-border">
          {COMANDOS.map(([cmd, desc]) => (
            <li key={cmd} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-4">
                <code className="shrink-0 text-body font-semibold text-brand-text sm:w-72">{cmd}</code>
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
