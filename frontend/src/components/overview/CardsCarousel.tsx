import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'

import { useGatinhoDaConta } from '../../api/hooks'
import type { CardInfo } from '../../api/types'
import { useMoney } from '../../lib/fx'
import { FlipCard } from '../fancy/FlipCard'
import { IconChevronLeft, IconChevronRight } from '../icons'
import { IconButton } from '../ui'

/** Um cartão do carrossel, sempre na moeda dele (a fatura é cobrada nessa moeda). */
function Slide({ card, i, total }: { card: CardInfo; i: number; total: number }) {
  const money = useMoney(card.moeda, null)
  const gatinhoDe = useGatinhoDaConta()
  return (
    <li
      className="flex w-full shrink-0 snap-center justify-center"
      aria-roledescription="slide"
      aria-label={`${i + 1} de ${total}: ${card.nome}`}
    >
      <FlipCard card={card} money={money} gatinho={gatinhoDe(card.id)} />
    </li>
  )
}

/**
 * Todos os cartões, um por vez: setas, deslizar no celular e as setas do teclado
 * (com o foco dentro do carrossel). Com um cartão só, sem setas.
 */
export function CardsCarousel({ cards }: { cards: CardInfo[] }) {
  const trilho = useRef<HTMLUListElement>(null)
  const [atual, setAtual] = useState(0)
  const total = cards.length

  // acompanha a posição quando a pessoa desliza com o dedo ou o trackpad
  useEffect(() => {
    const el = trilho.current
    if (!el) return
    const onScroll = () => setAtual(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)))
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  const ir = (i: number) => {
    const el = trilho.current
    const destino = Math.max(0, Math.min(total - 1, i))
    if (!el) return
    const reduzido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.scrollTo?.({ left: destino * el.clientWidth, behavior: reduzido ? 'auto' : 'smooth' })
    setAtual(destino)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (total < 2) return
    if (e.key === 'ArrowRight') ir(atual + 1)
    else if (e.key === 'ArrowLeft') ir(atual - 1)
    else if (e.key === 'Home') ir(0)
    else if (e.key === 'End') ir(total - 1)
    else return
    e.preventDefault()
  }

  return (
    <div role="region" aria-roledescription="carrossel" aria-label="Seus cartões" onKeyDown={onKeyDown} className="flex w-full min-w-0 flex-col gap-3">
      <ul ref={trilho} className="-my-4 flex snap-x snap-mandatory overflow-x-auto overflow-y-hidden py-4 scrollbar-none">
        {cards.map((c, i) => (
          <Slide key={c.id} card={c} i={i} total={total} />
        ))}
      </ul>
      {total > 1 && (
        <div className="flex items-center justify-center gap-3">
          <IconButton icon={IconChevronLeft} label="Cartão anterior" variant="secondary" size="sm" disabled={atual === 0} onClick={() => ir(atual - 1)} />
          <p className="min-w-16 text-center text-caption text-text-muted" aria-live="polite">
            {atual + 1} de {total}
          </p>
          <IconButton
            icon={IconChevronRight}
            label="Próximo cartão"
            variant="secondary"
            size="sm"
            disabled={atual >= total - 1}
            onClick={() => ir(atual + 1)}
          />
        </div>
      )}
    </div>
  )
}
