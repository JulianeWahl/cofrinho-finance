import { useCategories } from '../api/hooks'
import { useScope } from '../app/scope'
import { TransactionsTable } from '../components/TransactionsTable'
import { Card, PageHeader } from '../components/ui'
import { ComingSoon, NoAccounts, ScopeGate } from './common'

export function TransactionsPage() {
  const { scope, ready, display } = useScope()
  const categories = useCategories()
  return (
    <>
      <PageHeader title="Transações" subtitle="Tudo o que entrou e saiu, com filtros." />
      <ScopeGate empty={<NoAccounts />}>
        <TransactionsTable
          enabled={ready}
          accountId={scope.kind === 'account' ? scope.id : undefined}
          categories={categories.data ?? []}
          currency={display}
        />
      </ScopeGate>
    </>
  )
}

export function CardsPage() {
  return (
    <>
      <PageHeader title="Cartões" subtitle="Limite, fatura aberta e o que vence a seguir." />
      <Card>
        <ComingSoon title="Seus cartões">
          Faturas mês a mês, limite usado e aviso antes do vencimento.
        </ComingSoon>
      </Card>
    </>
  )
}

export function InstallmentsPage() {
  return (
    <>
      <PageHeader title="Parcelamentos" subtitle="Compras parceladas e quanto ainda falta." />
      <Card>
        <ComingSoon title="Seus parcelamentos">
          Cada compra parcelada com barra de progresso, parcelas do mês e quando termina.
        </ComingSoon>
      </Card>
    </>
  )
}

export function SubscriptionsPage() {
  return (
    <>
      <PageHeader title="Assinaturas" subtitle="Serviços que cobram todo mês." />
      <Card>
        <ComingSoon title="Suas assinaturas">
          Quanto você gasta por mês e por ano com assinaturas, e o cofrinho encontra as que você esqueceu.
        </ComingSoon>
      </Card>
    </>
  )
}

export function CategoriesPage() {
  return (
    <>
      <PageHeader title="Categorias" subtitle="Grupos, subcategorias e emojis." />
      <Card>
        <ComingSoon title="Suas categorias">Organize os gastos em grupos e escolha um emoji para cada um.</ComingSoon>
      </Card>
    </>
  )
}
