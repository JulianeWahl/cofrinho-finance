import { IconBot } from '../components/icons'
import { Card, PageHeader } from '../components/ui'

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
  return (
    <>
      <PageHeader title="Bot do Telegram" subtitle="Lance gastos pelo celular sem abrir o app. É só mandar a mensagem." />
      <Card
        title={
          <span className="flex items-center gap-2">
            <IconBot className="size-5 text-brand-text" /> Comandos
          </span>
        }
      >
        <ul className="divide-y divide-border">
          {COMANDOS.map(([cmd, desc]) => (
            <li key={cmd} className="flex flex-col gap-0.5 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-baseline sm:gap-4">
              <code className="shrink-0 text-body font-semibold text-brand-text sm:w-72">{cmd}</code>
              <span className="text-body text-text-muted">{desc}</span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  )
}
