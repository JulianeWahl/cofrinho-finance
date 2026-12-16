/*
 * Vitrine dos componentes base (só em desenvolvimento: /componentes.html).
 * Não entra no build de produção: o Vite só empacota o index.html.
 */
import { StrictMode, useState } from 'react'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'

import '../index.css'
import { ThemeToggle } from '../components/fancy/ThemeToggle'
import { IconArrowIn, IconArrowOut, IconCheck, IconPencil, IconPlus, IconSearch, IconTrash, IconWallet } from '../components/icons'
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  ConfirmDialog,
  Dialog,
  DialogForm,
  Empty,
  EmptyState,
  ErrorState,
  Field,
  IconButton,
  Money,
  PageHeader,
  Progress,
  QueryState,
  Segmented,
  Select,
  Skeleton,
  Spinner,
  Stat,
  TextInput,
  ToastProvider,
  useToast,
} from '../components/ui'
import { initTheme } from '../lib/theme'

initTheme()

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <Card title={titulo}>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </Card>
  )
}

function Vitrine() {
  const toast = useToast()
  const [seg, setSeg] = useState<'tudo' | 'saidas' | 'entradas'>('tudo')
  const [dialogo, setDialogo] = useState(false)
  const [confirma, setConfirma] = useState(false)
  const [nome, setNome] = useState('Nubank')

  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-8 sm:px-6">
      <PageHeader title="Componentes" subtitle="Base do cofrinho: só tokens semânticos." actions={<ThemeToggle />} />

      <Secao titulo="Botões">
        <Button variant="primary" icon={IconPlus}>
          Nova conta
        </Button>
        <Button>Secundário</Button>
        <Button variant="ghost">Fantasma</Button>
        <Button variant="danger" icon={IconTrash}>
          Excluir
        </Button>
        <Button variant="danger-quiet">Excluir (discreto)</Button>
        <Button variant="primary" loading>
          Salvando…
        </Button>
        <Button disabled>Desabilitado</Button>
        <Button size="sm">Pequeno</Button>
        <ButtonLink href="#" variant="secondary">
          Link com cara de botão
        </ButtonLink>
        <IconButton icon={IconPencil} label="Editar" />
        <IconButton icon={IconSearch} label="Buscar" variant="secondary" />
        <IconButton icon={IconTrash} label="Excluir" variant="danger-quiet" size="sm" />
      </Secao>

      <Secao titulo="Dinheiro">
        <div className="grid w-full gap-2 sm:grid-cols-2">
          {[
            ['Saldo (auto)', <Money key="a" value={36239.98} />],
            ['Saldo negativo (auto)', <Money key="b" value={-2982.77} />],
            ['Entrada (sinal + cor)', <Money key="c" value={6500} tone />],
            ['Saída (sinal + cor)', <Money key="d" value={-24.94} tone />],
            ['Saída neutra (só sinal)', <Money key="e" value={-312.4} sign="always" />],
            ['Euro', <Money key="f" value={-8.4} currency="EUR" sign="always" />],
            ['Compacto (eixos)', <Money key="g" value={12500} compact />],
          ].map(([rotulo, valor]) => (
            <div key={String(rotulo)} className="flex items-center justify-between rounded-field bg-fill px-3 py-2 text-body">
              <span className="text-text-muted">{rotulo}</span>
              <span className="font-semibold">{valor}</span>
            </div>
          ))}
        </div>
      </Secao>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Saldo" icon={IconWallet} value={<Money value={36239.98} />} hint="R$ 33.980,89 no início do mês" />
        <Stat label="Fluxo do mês" icon={IconArrowIn} value={<Money value={4465.47} sign="always" />} tone="positive" hint="entrou mais do que saiu" />
        <Stat label="Limite disponível" icon={IconArrowOut} value={<Money value={1417.29} />} progress={72} progressLabel="Limite usado" hint="de R$ 5 mil" href="#" />
        <Stat label="Carregando" value="" loading />
      </div>

      <Secao titulo="Selos e progresso">
        <Badge>Neutro</Badge>
        <Badge tone="brand">Aberta</Badge>
        <Badge tone="positive" icon={IconCheck}>
          Paga
        </Badge>
        <Badge tone="negative">Atrasada</Badge>
        <Badge tone="warning">Vence amanhã</Badge>
        <Badge tone="info">Parcela 3/6</Badge>
        <div className="w-full space-y-2">
          <Progress value={33} label="Pago" />
          <Progress value={72} label="Limite" tone="warning" />
          <Progress value={92} label="Limite" tone="negative" />
        </div>
      </Secao>

      <Card title="Campos">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Nome">
            <TextInput value={nome} onChange={(e) => setNome(e.target.value)} />
          </Field>
          <Field label="Limite" error="Informe um valor maior que zero.">
            <TextInput placeholder="5.000,00" inputMode="decimal" />
          </Field>
          <Select label="Moeda">
            <option>BRL</option>
            <option>EUR</option>
          </Select>
        </div>
        <div className="mt-4">
          <Segmented
            label="Tipo"
            value={seg}
            onChange={setSeg}
            options={[
              { value: 'tudo', label: 'Tudo' },
              { value: 'saidas', label: 'Saídas' },
              { value: 'entradas', label: 'Entradas' },
            ]}
          />
        </div>
      </Card>

      <Secao titulo="Estados">
        <div className="grid w-full gap-3 sm:grid-cols-2">
          <ErrorState error={new Error('Não foi possível carregar as faturas.')} onRetry={() => toast({ title: 'Tentando de novo…', tone: 'info' })} />
          <div className="flex flex-col gap-2 rounded-field border border-border p-3">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-3 w-24" />
          </div>
          <QueryState query={{ data: undefined, isPending: true, error: null }}>{() => null}</QueryState>
          <QueryState query={{ data: [] as number[], isPending: false, error: null }} isEmpty={(d) => d.length === 0} empty={<Empty>Nenhuma assinatura ainda.</Empty>}>
            {() => null}
          </QueryState>
        </div>
        <div className="w-full">
          <EmptyState title="Seu cofrinho ainda está vazio" action={<Button variant="primary">Adicionar conta</Button>}>
            Conecte um banco ou crie uma conta manual para começar.
          </EmptyState>
        </div>
        <Spinner />
      </Secao>

      <Secao titulo="Diálogos e avisos">
        <Button onClick={() => setDialogo(true)}>Abrir diálogo</Button>
        <Button variant="danger-quiet" onClick={() => setConfirma(true)}>
          Confirmar exclusão
        </Button>
        <Button onClick={() => toast({ title: 'Conta conectada', description: 'Nubank · 12 lançamentos importados.' })}>Toast sucesso</Button>
        <Button onClick={() => toast({ title: 'Falha ao sincronizar', description: 'O banco não respondeu.', tone: 'error' })}>Toast erro</Button>
      </Secao>

      <Dialog open={dialogo} title="Nova conta" description="Conta manual, sem conectar banco." onClose={() => setDialogo(false)}>
        <DialogForm submitLabel="Criar conta" pending={false} error={null} onCancel={() => setDialogo(false)} onSubmit={() => setDialogo(false)}>
          <Field label="Nome">
            <TextInput placeholder="Nubank" />
          </Field>
        </DialogForm>
      </Dialog>
      <ConfirmDialog open={confirma} title="Excluir Nubank?" pending={false} error={null} onClose={() => setConfirma(false)} onConfirm={() => setConfirma(false)}>
        Isso apaga a conta e todos os lançamentos dela. Não dá para desfazer.
      </ConfirmDialog>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <div className="min-h-dvh">
        <Vitrine />
      </div>
    </ToastProvider>
  </StrictMode>,
)
