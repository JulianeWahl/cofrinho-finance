import { useState } from 'react'

import { useApiMutation, useCategoryTree } from '../../api/hooks'
import type { Tipo } from '../../api/types'
import { useScope } from '../../app/scope'
import { erroDoCampo } from '../../api/client'
import { contagem, erroData, erroValor, LIMITES, limitesDeData, temErro } from '../../lib/limites'
import { parseMoney } from '../../lib/money'
import { todayIso } from '../../lib/month'
import { AccountSelect, CategoryPicker, DialogForm, Field, TextInput } from '../forms'
import { Segmented } from '../ui'

/**
 * Lançamento rápido (o "+" da barra de baixo): um gasto ou uma entrada à mão.
 * Usa as mesmas peças dos formulários de parcela e assinatura e o POST /transactions
 * que já existia (o bot do Telegram grava pelo mesmo caminho).
 */
export function LancamentoRapido({ onDone }: { onDone: () => void }) {
  const { accounts, moeda, scope } = useScope()
  const tree = useCategoryTree()
  const contas = accounts.filter((a) => a.moeda === moeda)
  const inicial = scope.kind === 'account' ? scope.id : (contas.find((a) => a.tipo !== 'CARTAO') ?? contas[0])?.id
  const [tipo, setTipo] = useState<Tipo>('DESPESA')
  const [conta, setConta] = useState<number | ''>(inicial ?? '')
  const [categoria, setCategoria] = useState<number | ''>('')
  const [descricao, setDescricao] = useState('')
  const [valor, setValor] = useState('')
  const [data, setData] = useState(todayIso)
  const criar = useApiMutation<object>('POST', () => '/transactions', { salvo: 'Lançamento registrado.' })

  const total = parseMoney(valor)
  const erros = {
    valor: erroValor(valor) ?? erroDoCampo(criar.error, 'valor'),
    descricao: erroDoCampo(criar.error, 'descricao'),
    data: erroData(data) ?? erroDoCampo(criar.error, 'data'),
  }

  return (
    <DialogForm
      submitLabel="Lançar"
      pending={criar.isPending}
      error={criar.error}
      onCancel={onDone}
      onSubmit={() => {
        if (temErro(erros) || total === null || conta === '' || categoria === '') return
        criar.mutate(
          { accountId: conta, categoryId: categoria, tipo, valor: total, descricao: descricao.trim(), data },
          { onSuccess: onDone },
        )
      }}
    >
      <Segmented
        label="Tipo de lançamento"
        value={tipo}
        onChange={(t) => {
          setTipo(t)
          setCategoria('')
        }}
        options={[
          { value: 'DESPESA', label: 'Gasto' },
          { value: 'RECEITA', label: 'Entrada' },
        ]}
      />
      <Field label="Valor" error={erros.valor}>
        <TextInput required inputMode="decimal" aria-invalid={!!erros.valor} value={valor} onChange={(e) => setValor(e.target.value)} placeholder="42,90" />
      </Field>
      <Field label="Descrição" error={erros.descricao} hint={contagem(descricao, LIMITES.descricao)}>
        <TextInput maxLength={LIMITES.descricao} value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Padaria" />
      </Field>
      <AccountSelect accounts={contas.length ? contas : accounts} value={conta} onChange={setConta} />
      {tree.data && <CategoryPicker tree={tree.data} tipo={tipo} value={categoria} onChange={setCategoria} />}
      <Field label="Data" error={erros.data}>
        <TextInput required type="date" {...limitesDeData()} aria-invalid={!!erros.data} value={data} onChange={(e) => setData(e.target.value)} />
      </Field>
    </DialogForm>
  )
}
