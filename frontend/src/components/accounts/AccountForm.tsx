import { useMemo, useState } from 'react'

import { useApiMutation, useMe, useTrocarGatinhoConta } from '../../api/hooks'
import { useScope } from '../../app/scope'
import type { Account, Moeda, TipoConta } from '../../api/types'
import { sugerirMoeda } from '../../lib/moedaSugerida'
import { erroDoCampo } from '../../api/client'
import { contagem, erroDia, erroValor, lerValor, LIMITES, temErro } from '../../lib/limites'
import { DialogForm, Field, IntInput, MenuCampo, MoneyInput, Segmented, TextInput } from '../ui'
import { GradeDeGatinhos } from '../GradeDeGatinhos'
import { sortearGatinhoLivre } from './GatinhoDaConta'
import { TIPO_NOME } from './tipos'


/** Atalhos de conta manual: preenchem nome, banco, tipo e moeda de uma vez. */
const ATALHOS: { label: string; nome: string; instituicao: string; tipo: TipoConta; moeda: Moeda }[] = [
  { label: 'Nubank', nome: 'Nubank', instituicao: 'Nu Pagamentos', tipo: 'CORRENTE', moeda: 'BRL' },
  { label: 'Wise (EUR)', nome: 'Wise', instituicao: 'Wise', tipo: 'CORRENTE', moeda: 'EUR' },
  { label: 'Nomad (USD)', nome: 'Nomad', instituicao: 'Nomad', tipo: 'CORRENTE', moeda: 'USD' },
  { label: 'Poupança', nome: 'Poupança', instituicao: '', tipo: 'POUPANCA', moeda: 'BRL' },
  { label: 'Carteira', nome: 'Carteira', instituicao: '', tipo: 'CARTEIRA', moeda: 'BRL' },
]

/**
 * Criar ou editar uma conta (corrente, poupança, carteira ou cartão).
 * Usado no diálogo "Adicionar conta" e em Configurações > Contas (editar).
 */
export function AccountForm({
  conta,
  onDone,
  onCancel,
  cancelLabel,
}: {
  conta?: Account
  onDone: (criada?: Account) => void
  onCancel: () => void
  cancelLabel?: string
}) {
  const editar = conta !== undefined
  const [nome, setNome] = useState(conta?.nome ?? '')
  const [instituicao, setInstituicao] = useState(conta?.instituicao ?? '')
  const [moeda, setMoedaEscolhida] = useState<Moeda>(conta?.moeda ?? 'BRL')
  // a pessoa escolheu a moeda (ou um atalho): a sugestão pelo nome não mexe mais
  const [moedaTocada, setMoedaTocada] = useState(false)
  const setMoeda = (m: Moeda) => {
    setMoedaTocada(true)
    setMoedaEscolhida(m)
  }
  const sugestao = editar ? null : sugerirMoeda(nome, instituicao)
  const [sugestaoAplicada, setSugestaoAplicada] = useState<string | null>(null)
  const chaveSugestao = sugestao?.tipo === 'moeda' ? `${sugestao.banco}:${sugestao.moeda}` : null
  if (!moedaTocada && sugestao?.tipo === 'moeda' && chaveSugestao !== sugestaoAplicada) {
    // banco brasileiro: já deixa em reais (aparece marcado para confirmar)
    setSugestaoAplicada(chaveSugestao)
    setMoedaEscolhida(sugestao.moeda)
  }
  const [tipo, setTipo] = useState<TipoConta>(conta?.tipo ?? 'CORRENTE')
  const cartao = tipo === 'CARTAO'
  const br = (n: number | null | undefined) => (n == null ? '' : String(cartao ? -n : n).replace('.', ','))
  const [saldo, setSaldo] = useState(br(conta?.saldoInicial))
  const [limite, setLimite] = useState(conta?.limite != null ? String(conta.limite).replace('.', ',') : '')
  const [fecha, setFecha] = useState(conta?.diaFechamento ? String(conta.diaFechamento) : '')
  const [vence, setVence] = useState(conta?.diaVencimento ? String(conta.diaVencimento) : '')
  // o gatinho: conta nova já nasce com um livre sorteado; na edição, a troca salva na hora
  const { accounts } = useScope()
  const avatar = useMe(true).data?.avatar
  // o sorteio refaz quando o avatar e as contas chegam; depois que a pessoa escolhe, vale a escolha
  const usados = accounts.map((a) => a.gatinho).join(',')
  const sorteado = useMemo(() => sortearGatinhoLivre(avatar, usados ? usados.split(',').map(Number) : []), [avatar, usados])
  const [escolhido, setGatinhoNovo] = useState<number | null>(null)
  const gatinhoNovo = escolhido ?? sorteado
  const trocarGatinho = useTrocarGatinhoConta(conta?.id ?? 0)
  const gatinhoAtual = editar ? (accounts.find((a) => a.id === conta.id)?.gatinho ?? conta.gatinho) : gatinhoNovo
  // criar conta só acontece no fluxo de conectar, que já avisa sozinho; aqui só avisamos a edição
  const salvar = useApiMutation<object, Account>(
    editar ? 'PUT' : 'POST',
    () => (editar ? `/accounts/${conta.id}` : '/accounts'),
    editar ? { salvo: (r) => (r.tipo === 'CARTAO' ? `Cartão ${r.nome} atualizado.` : `Conta ${r.nome} atualizada.`) } : {},
  )

  // saldo pode ser negativo (cheque especial); no cartão é "quanto já deve"
  const negativo = saldo.trim().startsWith('-') || saldo.trim().startsWith('−')
  const saldoNum = saldo.trim() === '' ? 0 : (lerValor(saldo.replace(/^[-−]/, ''))?.n ?? null)
  const lim = lerValor(limite)?.n ?? null
  const dia = (s: string) => (/^\d{1,2}$/.test(s) && +s >= 1 && +s <= 31 ? +s : null)
  const campo = (c: string) => erroDoCampo(salvar.error, c)
  const erros = {
    nome: campo('nome'),
    instituicao: campo('instituicao'),
    saldo: erroValor(saldo, 'qualquer') ?? campo('saldoInicial'),
    limite: cartao ? (erroValor(limite, 'zero-ou-mais') ?? campo('limite')) : null,
    fecha: cartao ? (erroDia(fecha) ?? campo('diaFechamento')) : null,
    vence: cartao ? (erroDia(vence) ?? campo('diaVencimento')) : null,
  }
  const invalido =
    temErro(erros) || saldoNum === null || (cartao && (lim === null || dia(fecha) === null || dia(vence) === null))

  // trocar entre cartão e conta comum não é permitido depois de criada
  const tiposPermitidos = (Object.keys(TIPO_NOME) as TipoConta[]).filter(
    (t) => !editar || (t === 'CARTAO') === (conta.tipo === 'CARTAO'),
  )

  return (
    <DialogForm
      submitLabel={editar ? 'Salvar' : 'Criar conta'}
      cancelLabel={cancelLabel}
      pending={salvar.isPending}
      error={salvar.error}
      onCancel={onCancel}
      onSubmit={() => {
        if (invalido || saldoNum === null) return
        const valorSaldo = cartao || negativo ? -saldoNum : saldoNum
        salvar.mutate(
          {
            nome: nome.trim(),
            instituicao: instituicao.trim() || null,
            moeda,
            tipo,
            saldoInicial: valorSaldo,
            limite: cartao ? lim : null,
            diaFechamento: cartao ? dia(fecha) : null,
            diaVencimento: cartao ? dia(vence) : null,
            ...(editar ? {} : { gatinho: gatinhoNovo }),
          },
          { onSuccess: (criada) => onDone(criada) },
        )
      }}
    >
      {!editar && (
        <div className="flex flex-col gap-1.5">
          <span className="text-caption font-semibold text-text-muted" id="atalhos-conta">
            Atalhos
          </span>
          <div role="group" aria-labelledby="atalhos-conta" className="flex flex-wrap gap-2">
            {ATALHOS.map((a) => {
              const ativo = nome === a.nome && tipo === a.tipo && moeda === a.moeda
              return (
                <button
                  key={a.label}
                  type="button"
                  aria-pressed={ativo}
                  onClick={() => {
                    setNome(a.nome)
                    setInstituicao(a.instituicao)
                    setTipo(a.tipo)
                    setMoeda(a.moeda)
                  }}
                  className={`hit-44 h-8 rounded-full border px-3 text-caption font-semibold transition-colors duration-fast ${
                    ativo ? 'border-brand bg-brand-soft text-brand-text' : 'border-border text-text-muted hover:bg-fill hover:text-text'
                  }`}
                >
                  {a.label}
                </button>
              )
            })}
          </div>
        </div>
      )}

      <GradeDeGatinhos
        nome="gatinho-da-conta"
        legenda="Gatinho da conta"
        ajuda={editar ? 'Troca na hora, sem precisar salvar.' : undefined}
        compacta
        atual={gatinhoAtual}
        onEscolher={(g) => (editar ? trocarGatinho.mutate(g) : setGatinhoNovo(g))}
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nome" error={erros.nome} hint={contagem(nome, LIMITES.nome)}>
          <TextInput
            required
            autoFocus
            maxLength={LIMITES.nome}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Nubank"
          />
        </Field>
        <Field label="Banco (opcional)" error={erros.instituicao} hint={contagem(instituicao, LIMITES.nome)}>
          <TextInput
            maxLength={LIMITES.nome}
            value={instituicao}
            onChange={(e) => setInstituicao(e.target.value)}
            placeholder="Nu Pagamentos"
          />
        </Field>
        <MenuCampo<TipoConta> label="Tipo" value={tipo} onChange={setTipo} options={tiposPermitidos.map((t) => ({ value: t, label: TIPO_NOME[t] }))} />
        <div className="flex flex-col gap-1.5">
          <span className="text-caption font-semibold text-text-muted">Moeda</span>
          {editar ? (
            <span className="flex h-11 items-center text-body text-text pointer-fine:h-10">
              {moeda} <span className="ml-2 text-caption text-text-subtle">não muda depois de criada</span>
            </span>
          ) : (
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
          )}
          {sugestao?.tipo === 'perguntar' && !moedaTocada && (
            <span role="status" className="text-caption text-warning">
              {sugestao.banco} guarda dinheiro em várias moedas. Em qual moeda é esta conta?
            </span>
          )}
          {sugestao?.tipo === 'moeda' && !moedaTocada && moeda === sugestao.moeda && (
            <span className="text-caption text-text-muted">
              {sugestao.banco} é um banco brasileiro, então deixamos em reais. Confira.
            </span>
          )}
        </div>
      </div>
      <Field
        label={cartao ? 'Quanto já devia ao começar' : 'Saldo inicial'}
        hint={cartao ? 'Fatura em aberto antes de usar o Cofrinho.' : 'Saldo antes do primeiro lançamento (use − se negativo).'}
        error={erros.saldo}
      >
        <MoneyInput aria-invalid={!!erros.saldo} placeholder="0,00" negativo value={saldo} onChange={setSaldo} />
      </Field>
      {cartao && (
        <div className="grid grid-cols-3 gap-3">
          <Field label="Limite" error={erros.limite}>
            <MoneyInput required aria-invalid={!!erros.limite} placeholder="5.000,00" value={limite} onChange={setLimite} />
          </Field>
          <Field label="Fecha dia" error={erros.fecha}>
            <IntInput required aria-invalid={!!erros.fecha} placeholder="3" max={31} value={fecha} onChange={setFecha} />
          </Field>
          <Field label="Vence dia" error={erros.vence}>
            <IntInput required aria-invalid={!!erros.vence} placeholder="10" max={31} value={vence} onChange={setVence} />
          </Field>
        </div>
      )}
    </DialogForm>
  )
}
