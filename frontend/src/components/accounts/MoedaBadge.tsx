import type { Moeda } from '../../api/types'
import { Badge } from '../ui'

/** Selo com a moeda da conta (BRL, EUR, USD): toda conta mostra a sua. */
export function MoedaBadge({ moeda }: { moeda: Moeda }) {
  return (
    <Badge>
      <span className="sr-only">moeda </span>
      {moeda}
    </Badge>
  )
}
