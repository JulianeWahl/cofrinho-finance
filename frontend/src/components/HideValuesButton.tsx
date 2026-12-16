import { useValuesHidden } from '../lib/privacy'
import { IconEye, IconEyeOff } from './icons'
import { Tooltip } from './ui'

/**
 * O olhinho: troca todo dinheiro do app por "R$ ••••" e volta. O nome acessível é
 * fixo ("Esconder valores") e o estado vai em aria-pressed (ligado = escondidos).
 * md: 44px (barra do topo); sm: ícone menor ao lado de um rótulo, com 44px de toque.
 */
export function HideValuesButton({ size = 'md', side = 'bottom' }: { size?: 'md' | 'sm'; side?: 'top' | 'bottom' | 'right' }) {
  const [ocultos, setOcultos] = useValuesHidden()
  const Icone = ocultos ? IconEyeOff : IconEye
  const tamanho = size === 'md' ? 'size-11' : 'hit-44 size-8'
  return (
    <Tooltip label={ocultos ? 'Mostrar valores' : 'Esconder valores'} side={side}>
      <button
        type="button"
        aria-pressed={ocultos}
        aria-label="Esconder valores"
        onClick={() => setOcultos(!ocultos)}
        className={`flex shrink-0 items-center justify-center rounded-full transition-colors duration-fast hover:bg-fill hover:text-text ${tamanho} ${
          ocultos ? 'bg-fill text-brand-text' : 'text-text-muted'
        }`}
      >
        <Icone className={size === 'md' ? 'size-5' : 'size-4'} />
      </button>
    </Tooltip>
  )
}
