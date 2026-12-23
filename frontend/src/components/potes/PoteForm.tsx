import { useState } from 'react'

import { useApiMutation } from '../../api/hooks'
import type { Moeda, Pote } from '../../api/types'
import { erroDoCampo } from '../../api/client'
import { contagem, erroValor, LIMITES, temErro } from '../../lib/limites'
import { parseMoney } from '../../lib/money'
import { currentMonth } from '../../lib/month'
import { IconPicker } from '../forms'
import { DialogForm, Field, Segmented, TextInput } from '../ui'

/** Criar ou editar um pote. No pote Reserva só mudam nome, ícone e prazo. */
export function PoteForm({ pote, reserva = false, onDone, onCancel }: { pote?: Pote; reserva?: boolean; onDone: () => void; onCancel: () => void }) {
  const editar = pote !== undefined
  const ehReserva = pote ? pote.tipo === 'RESERVA' : reserva
  const [nome, setNome] = useState(pote?.nome ?? (ehReserva ? 'Reserva de emergência' : ''))
  const [icone, setIcone] = useState<string>(pote?.icone ?? (ehReserva ? 'dinheiro' : 'presente'))
  const [moeda, setMoeda] = useState<Moeda>(pote?.moeda ?? 'BRL')
  const [meta, setMeta] = useState(pote?.meta != null && !ehReserva ? String(pote.meta).replace('.', ',') : '')
  const [prazo, setPrazo] = useState(pote?.prazo ?? '')
  const salvar = useApiMutation<object, Pote>(editar ? 'PUT' : 'POST', () => (editar ? `/potes/${pote.id}` : '/potes'), {
    salvo: (r) => (editar ? `Pote ${r.nome} atualizado.` : `Pote ${r.nome} criado.`),
  })
  const metaNum = parseMoney(meta)
  const erros = {
    nome: erroDoCampo(salvar.error, 'nome'),
    meta: ehReserva ? null : (erroValor(meta) ?? erroDoCampo(salvar.error, 'meta')),
  }
  const problema = temErro(erros)

  return (
    <DialogForm
      submitLabel={editar ? 'Salvar' : 'Criar pote'}
      pending={salvar.isPending}
      error={salvar.error}
      onCancel={onCancel}
      onSubmit={() => {
        if (problema) return
        salvar.mutate(
          {
            nome: nome.trim(),
            icone,
            // sem escolha de cor (as ilustrações já têm a cor padrão): a que estava salva fica
            cor: pote?.cor ?? null,
            moeda: ehReserva ? 'BRL' : moeda,
            meta: ehReserva ? null : metaNum,
            prazo: prazo || null,
            tipo: ehReserva ? 'RESERVA' : 'COMUM',
          },
          { onSuccess: onDone },
        )
      }}
    >
      {ehReserva && (
        <p className="rounded-control bg-surface-sunken px-3 py-2.5 text-body text-text-muted">
          Este pote acompanha a reserva de emergência do Patrimônio. O valor guardado e a meta (meses da meta vezes o
          gasto médio por mês) vêm de lá.
        </p>
      )}
      <Field label="Nome" error={erros.nome} hint={contagem(nome, LIMITES.nome)}>
        <TextInput required autoFocus maxLength={LIMITES.nome} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Viagem a Lisboa" />
      </Field>
      {!ehReserva && (
        <div className="grid gap-3 sm:grid-cols-2">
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
          <Field label="Meta" error={erros.meta}>
            <TextInput required inputMode="decimal" aria-invalid={!!erros.meta} value={meta} onChange={(e) => setMeta(e.target.value)} placeholder="3.000,00" />
          </Field>
        </div>
      )}
      <Field label="Prazo (opcional)" hint="Com prazo, o Cofrinho calcula quanto guardar por mês.">
        <TextInput type="month" min={currentMonth()} value={prazo} onChange={(e) => setPrazo(e.target.value)} className="sm:w-56" />
      </Field>
      {/* sem <label> em volta: clicar no título escolheria o primeiro botão da grade */}
      <div className="flex flex-col gap-1.5">
        <span className="text-caption font-semibold text-text-muted" aria-hidden>
          Ícone
        </span>
        <IconPicker value={icone} onChange={setIcone} />
      </div>
    </DialogForm>
  )
}
