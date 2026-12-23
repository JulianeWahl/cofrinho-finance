import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { ComponentType, ReactNode, SVGProps } from 'react'

import { api } from '../../api/client'
import { useBancoAtivo, useBotInfo } from '../../api/hooks'
import type { Owner } from '../../api/types'
import { useConnectAccount } from '../../app/connect/ConnectAccount'
import { href } from '../../lib/router'
import { IconBank, IconBot, IconChart, IconFile, IconJar } from '../icons'
import { Mascote } from '../Mascote'
import { Button, Dialog } from '../ui'

interface Passo {
  titulo: string
  icone: ComponentType<SVGProps<SVGSVGElement>>
  texto: ReactNode
}

/**
 * Tour rápido para quem começa do zero: 4 passos, dá para pular, e não volta depois de
 * visto ou pulado (o servidor guarda). Teclado e leitor de tela: é um diálogo, com o
 * título do passo anunciado e "Passo N de 4" no texto.
 */
export function TourBoasVindas({ nome }: { nome: string }) {
  const qc = useQueryClient()
  const connect = useConnectAccount()
  const bot = useBotInfo()
  const bancoAtivo = useBancoAtivo() === true
  const [passo, setPasso] = useState(0)
  const [aberto, setAberto] = useState(true)
  const usuarioBot = bot.data?.usuario ? `@${bot.data.usuario}` : 'o bot do cofrinho'

  const PASSOS: Passo[] = [
    {
      titulo: `Boas-vindas, ${nome}!`,
      icone: bancoAtivo ? IconBank : IconFile,
      texto: (
        <>
          {bancoAtivo
            ? 'Comece pelas suas contas. Conecte o banco pelo Open Finance, importe um extrato OFX (a moeda vem do próprio arquivo) ou crie uma conta à mão.'
            : 'Comece pelas suas contas. Importe o extrato do banco (OFX), que já traz a moeda certa, ou crie uma conta à mão.'}
        </>
      ),
    },
    {
      titulo: 'Panorama, uma moeda por vez',
      icone: IconChart,
      texto: (
        <>
          Saldo, fluxo do mês, cartões, calendário e categorias num lugar só. Com contas em mais de uma moeda, as abas
          R$ | € | US$ aparecem no topo. Se preferir tudo somado, ligue a conversão em Configurações → Aparência.
        </>
      ),
    },
    {
      titulo: 'Patrimônio e Potes',
      icone: IconJar,
      texto: (
        <>
          No Patrimônio, contas e investimentos juntos, com a reserva de emergência. Nos Potes, separe o dinheiro por
          objetivo e veja quanto guardar por mês para chegar lá.
        </>
      ),
    },
    {
      titulo: 'Lance pelo Telegram',
      icone: IconBot,
      texto: (
        <>
          <span className="block">
            Mande <code className="font-semibold text-brand-text">/gasto 25,90 Mercado</code> para {usuarioBot} e o
            lançamento entra na hora. Para ligar o Telegram a esta conta, são dois passos.
          </span>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>Abra a página Bot e toque em Gerar código.</li>
            <li>
              Mande <code className="font-semibold text-brand-text">/vincular</code> e o código de 6 dígitos para{' '}
              {usuarioBot} (ou toque no link, que já leva o código).
            </li>
          </ol>
        </>
      ),
    },
  ]

  const atual = PASSOS[passo]
  const ultimo = passo === PASSOS.length - 1
  const Icone = atual.icone

  /** Visto ou pulado: some agora e o servidor guarda, para não voltar. */
  function fechar(depois?: () => void) {
    setAberto(false)
    qc.setQueryData<Owner>(['me'], (o) => (o ? { ...o, tourVisto: true } : o))
    void api<Owner>('/auth/me/tour', { method: 'PUT' }).catch(() => {})
    depois?.()
  }

  return (
    <Dialog
      open={aberto}
      title={atual.titulo}
      description={`Passo ${passo + 1} de ${PASSOS.length}`}
      onClose={() => fechar()}
    >
      <div className="space-y-5">
        {passo === 0 && <Mascote tamanho={112} className="mx-auto size-28" prioridade />}
        <div className="flex items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-card bg-brand-soft text-brand-text" aria-hidden>
            <Icone className="size-6" />
          </span>
          <div className="text-body text-text-muted">{atual.texto}</div>
        </div>

        <div className="flex justify-center gap-1.5" aria-hidden>
          {PASSOS.map((p, i) => (
            <span
              key={p.titulo}
              className={`h-1.5 rounded-full transition-all duration-fast motion-reduce:transition-none ${
                i === passo ? 'w-6 bg-brand' : 'w-1.5 bg-border-strong'
              }`}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
          <Button variant="ghost" onClick={() => fechar()}>
            Pular o tour
          </Button>
          <div className="flex flex-wrap gap-2">
            {passo > 0 && <Button onClick={() => setPasso(passo - 1)}>Voltar</Button>}
            {passo === 0 &&
              (bancoAtivo ? (
                <Button onClick={() => fechar(() => connect.open())}>Adicionar conta</Button>
              ) : (
                // site público: o caminho principal é o extrato do banco
                <Button onClick={() => fechar(() => window.location.assign(href('/config', { secao: 'importar' })))}>
                  Importar extrato
                </Button>
              ))}
            {ultimo ? (
              <>
                <Button onClick={() => fechar(() => window.location.assign(href('/bot')))}>Abrir a página Bot</Button>
                <Button variant="primary" onClick={() => fechar()}>
                  Começar
                </Button>
              </>
            ) : (
              <Button variant="primary" onClick={() => setPasso(passo + 1)}>
                Próximo
              </Button>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  )
}
