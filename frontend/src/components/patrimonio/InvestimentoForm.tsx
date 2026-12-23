import { useState } from 'react'

import { useApiMutation } from '../../api/hooks'
import type { Investimento, InvestimentoRequest, Moeda, TipoInvestimento } from '../../api/types'
import { parseMoney } from '../../lib/money'
import { todayIso } from '../../lib/month'
import { DialogForm, Field, MenuCampo, Segmented, TextInput } from '../ui'
import { erroDoCampo } from '../../api/client'
import { contagem, erroValor, lerValor, temErro } from '../../lib/limites'

const TIPOS_INVESTIMENTO: { value: TipoInvestimento; label: string }[] = [
  { value: 'RENDA_FIXA', label: 'Renda fixa (CDB, LCI, LCA)' },
  { value: 'TESOURO', label: 'Tesouro Direto' },
  { value: 'FUNDO', label: 'Fundos' },
  { value: 'ACOES', label: 'Ações e ETFs' },
  { value: 'PREVIDENCIA', label: 'Previdência' },
  { value: 'CRIPTO', label: 'Cripto' },
  { value: 'CONTA_REMUNERADA', label: 'Conta remunerada' },
  { value: 'OUTRO', label: 'Outros' },
]

const br = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','))

/**
 * Criar ou editar um investimento cadastrado à mão. Valor aplicado e data vêm juntos:
 * com os dois, a tela compara o rendimento com o CDI e o IPCA do mesmo período.
 */
export function InvestimentoForm({
  investimento,
  onDone,
  onCancel,
}: {
  investimento?: Investimento
  onDone: () => void
  onCancel: () => void
}) {
  const editar = investimento !== undefined
  const [nome, setNome] = useState(investimento?.nome ?? '')
  const [tipo, setTipo] = useState<TipoInvestimento>(investimento?.tipo ?? 'RENDA_FIXA')
  const [moeda, setMoeda] = useState<Moeda>(investimento?.moeda ?? 'BRL')
  const [valor, setValor] = useState(br(investimento?.valor))
  const [taxa, setTaxa] = useState(investimento?.taxa ?? '')
  const [aplicado, setAplicado] = useState(br(investimento?.valorAplicado))
  const [dataAplicacao, setDataAplicacao] = useState(investimento?.dataAplicacao ?? '')
  const [vencimento, setVencimento] = useState(investimento?.vencimento ?? '')
  const salvar = useApiMutation<InvestimentoRequest & { id?: number }, Investimento>(
    editar ? 'PUT' : 'POST',
    () => (editar ? `/investimentos/${investimento.id}` : '/investimentos'),
    { salvo: (r) => (editar ? `${r.nome} atualizado.` : `${r.nome} adicionado.`) },
  )

  const valorNum = lerValor(valor)?.n ?? null
  const aplicadoNum = aplicado.trim() === '' ? null : parseMoney(aplicado)
  const temAplicado = aplicado.trim() !== ''
  const temData = dataAplicacao !== ''
  const erros = {
    nome: erroDoCampo(salvar.error, 'nome'),
    valor: erroValor(valor, 'zero-ou-mais') ?? erroDoCampo(salvar.error, 'valor'),
    aplicado: erroValor(aplicado) ?? erroDoCampo(salvar.error, 'valorAplicado'),
  }
  const problema = temErro(erros)
    ? 'Confira os campos destacados.'
    : temAplicado !== temData
      ? 'Para comparar com o CDI, preencha o valor aplicado e a data juntos (ou deixe os dois vazios).'
      : null

  return (
    <DialogForm
      submitLabel={editar ? 'Salvar' : 'Adicionar'}
      pending={salvar.isPending}
      error={salvar.error ?? (problema && !temErro(erros) ? new Error(problema) : null)}
      onCancel={onCancel}
      onSubmit={() => {
        if (problema || valorNum === null) return
        salvar.mutate(
          {
            nome: nome.trim(),
            tipo,
            moeda,
            valor: valorNum,
            valorAplicado: aplicadoNum,
            dataAplicacao: temData ? dataAplicacao : null,
            vencimento: vencimento || null,
            taxa: taxa.trim() || null,
          },
          { onSuccess: onDone },
        )
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nome" error={erros.nome} hint={contagem(nome, 120)}>
          <TextInput
            required
            autoFocus
            maxLength={120}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="CDB Banco Exemplo"
          />
        </Field>
        <MenuCampo<TipoInvestimento> label="Tipo" value={tipo} onChange={setTipo} options={TIPOS_INVESTIMENTO.map((t) => ({ value: t.value, label: t.label }))} />
        <div className="flex flex-col gap-1.5">
          <span className="text-caption font-semibold text-text-muted">Moeda</span>
          <Segmented<Moeda>
            label="Moeda"
            value={moeda}
            onChange={setMoeda}
            options={[
              { value: 'BRL', label: 'Real (BRL)' },
              { value: 'EUR', label: 'Euro (EUR)' },
              { value: 'USD', label: 'Dólar (USD)' },
            ]}
          />
        </div>
        <Field label="Quanto vale hoje" error={erros.valor}>
          <TextInput required inputMode="decimal" aria-invalid={!!erros.valor} value={valor} onChange={(e) => setValor(e.target.value)} placeholder="10.000,00" />
        </Field>
        <Field label="Taxa (opcional)" hint="Como o banco mostra: 110% do CDI, IPCA + 6%.">
          <TextInput maxLength={60} value={taxa} onChange={(e) => setTaxa(e.target.value)} placeholder="110% do CDI" />
        </Field>
        <Field label="Vencimento (opcional)">
          <TextInput type="date" value={vencimento} onChange={(e) => setVencimento(e.target.value)} />
        </Field>
      </div>

      <fieldset className="mt-1 rounded-control border border-border p-3">
        <legend className="px-1 text-caption font-semibold text-text-muted">Para comparar com o CDI (opcional)</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Valor aplicado" error={erros.aplicado}>
            <TextInput inputMode="decimal" aria-invalid={!!erros.aplicado} value={aplicado} onChange={(e) => setAplicado(e.target.value)} placeholder="9.000,00" />
          </Field>
          <Field label="Data da aplicação">
            <TextInput type="date" max={todayIso()} value={dataAplicacao} onChange={(e) => setDataAplicacao(e.target.value)} />
          </Field>
        </div>
      </fieldset>
    </DialogForm>
  )
}
