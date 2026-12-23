/*
 * From Uiverse.io by Praashoo7 - https://uiverse.io/Praashoo7/black-lizard-62
 * MIT License, Copyright (c) Praashoo7 (Prashant)
 */
import './FlipCard.css'

import { useState } from 'react'

import type { CardInfo } from '../../api/types'
import type { Money } from '../../lib/fx'
import { sugerirMoeda } from '../../lib/moedaSugerida'
import { Avatar } from '../Avatar'
import { CHIP_PNG, CONTACTLESS_PNG } from './cardImages'

/** O banco do cartão: o informado; senão, o que dá para reconhecer no nome ("Nubank Roxinho"). */
function bancoDe(card: CardInfo): string | null {
  return card.instituicao?.trim() || sugerirMoeda(card.nome, '')?.banco || null
}

function diaMes(iso: string): string {
  const [, m, d] = iso.split('-')
  return `${d} / ${m}`
}

/**
 * Cartão preto que vira: na frente a fatura aberta e o vencimento, no verso o limite.
 * No computador vira ao passar o mouse; no celular, com um toque.
 * O tamanho todo acompanha `size` (px do font-size; 16 = 240×154).
 * "Ilha escura" (data-theme="dark"): o cartão é preto nos dois temas do app.
 */
export function FlipCard({
  card,
  money,
  titular,
  gatinho,
  size = 22,
  className = '',
}: {
  card: CardInfo
  money: Money
  titular?: string
  size?: number
  className?: string
  /** o gatinho do cartão (um dos 10 dos avatares), no canto de baixo da frente */
  gatinho?: number
}) {
  const [virado, setVirado] = useState(false)
  const fatura = card.faturaFechada && card.faturaFechada.diasAteVencer >= 0 ? card.faturaFechada : card.faturaAtual
  const usado = Math.round(card.percentualUsado)
  const banco = bancoDe(card)

  return (
    <div
      className={`cf-flip ${virado ? 'is-flipped' : ''} ${className}`}
      data-theme="dark"
      style={{ fontSize: size }}
      role="button"
      tabIndex={0}
      aria-label={`Cartão ${card.nome}${banco ? `, ${banco}` : ''}: fatura de ${money.format(fatura.total)}, vence ${diaMes(fatura.vencimento)}, limite de ${money.format(card.limite)}. Toque para ver o disponível.`}
      onClick={() => setVirado((v) => !v)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          setVirado((v) => !v)
        }
      }}
    >
      <div className="cf-flip-inner">
        <div className="cf-flip-front">
          {banco && <p className="cf-flip-heading">{banco.toUpperCase()}</p>}
          {/* sem bandeira: nada de logo oficial (Visa, Mastercard); o nome do banco já identifica o cartão */}
          <img className="cf-flip-chip" src={CHIP_PNG} alt="" />
          <img className="cf-flip-contactless" src={CONTACTLESS_PNG} alt="" />
          <p className="cf-flip-number">{money.format(fatura.total)}</p>
          <p className="cf-flip-date">
            <span className="cf-flip-valid">VENCE</span>
            {diaMes(fatura.vencimento)}
            <span className="cf-flip-valid cf-flip-limite">LIMITE</span>
            {money.format(card.limite)}
          </p>
          <p className="cf-flip-name">{titular ?? card.nome}</p>
          {gatinho !== undefined && <Avatar avatar={gatinho} nome={card.nome} className="cf-flip-gatinho" px={48} />}
        </div>
        <div className="cf-flip-back">
          <div className="cf-flip-strip" />
          <div className="cf-flip-mstrip" />
          <div className="cf-flip-sstrip">
            <p className="cf-flip-code">{usado}%</p>
          </div>
          <div className="cf-flip-back-info">
            <div>
              <span>DISPONÍVEL</span>
              <strong>{money.format(Math.max(0, card.disponivel))}</strong>
            </div>
            <div>
              <span>LIMITE</span>
              <strong>{money.format(card.limite)}</strong>
            </div>
            <div>
              <span>FECHA · VENCE</span>
              <strong>
                {card.diaFechamento} · {card.diaVencimento}
              </strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Texto do cartão vazio: no Panorama, sem nenhum cartão. */
export const CONVITE_CARTAO = 'Importe a fatura (OFX) ou cadastre seu cartão'

/**
 * O mesmo cartão preto, parado, para quem ainda não tem cartão: chip, o convite no lugar da
 * fatura e os traços no lugar do vencimento e do limite. As ações ficam fora dele (botões de verdade).
 */
export function CartaoVazio({ size = 22, className = '' }: { size?: number; className?: string }) {
  return (
    <div className={`cf-flip cf-flip-vazio ${className}`} data-theme="dark" style={{ fontSize: size }} role="img" aria-label={CONVITE_CARTAO}>
      <div className="cf-flip-inner">
        <div className="cf-flip-front">
          <img className="cf-flip-chip" src={CHIP_PNG} alt="" />
          <img className="cf-flip-contactless" src={CONTACTLESS_PNG} alt="" />
          <p className="cf-flip-convite">{CONVITE_CARTAO}</p>
          <p className="cf-flip-name">SEU CARTÃO</p>
        </div>
      </div>
    </div>
  )
}
