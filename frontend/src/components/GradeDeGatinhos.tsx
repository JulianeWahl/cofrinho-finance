import { Avatar, AVATARES_DISPONIVEIS } from './Avatar'
import { IconCheck } from './icons'

/**
 * Grade com os 10 gatinhos: um grupo de rádios (setas trocam, o atual fica marcado).
 * Usada no avatar do perfil e no gatinho de cada conta.
 */
export function GradeDeGatinhos({
  nome,
  legenda,
  ajuda,
  atual,
  onEscolher,
  disabled = false,
  compacta = false,
}: {
  /** name dos rádios (único na tela) */
  nome: string
  legenda: string
  ajuda?: string
  atual: number | undefined
  onEscolher: (gatinho: number) => void
  disabled?: boolean
  /** menor, para caber num formulário */
  compacta?: boolean
}) {
  return (
    <fieldset disabled={disabled}>
      <legend className={compacta ? 'text-caption font-semibold text-text-muted' : 'text-body font-semibold'}>{legenda}</legend>
      {ajuda && <p className="text-caption text-text-muted">{ajuda}</p>}
      <div className={`grid grid-cols-5 ${compacta ? 'mt-1.5 gap-1.5' : 'mt-4 gap-2 sm:gap-3'}`}>
        {AVATARES_DISPONIVEIS.map((n) => {
          const marcado = atual === n
          return (
            <label
              key={n}
              className={`relative flex cursor-pointer items-center justify-center rounded-card border-2 ${compacta ? 'p-1' : 'p-1.5'} transition-colors duration-fast has-focus-visible:outline-2 has-focus-visible:outline-focus ${
                marcado ? 'border-brand bg-brand-soft' : 'border-transparent hover:bg-fill'
              }`}
            >
              <input
                type="radio"
                name={nome}
                value={n}
                checked={marcado}
                onChange={() => onEscolher(n)}
                className="sr-only"
                aria-label={`Gatinho ${n}`}
              />
              <Avatar avatar={n} className={compacta ? 'size-full max-w-12' : 'size-full max-w-20'} px={compacta ? 48 : 80} />
              {marcado && (
                <span className="absolute top-0.5 right-0.5 flex size-5 items-center justify-center rounded-full bg-brand text-on-brand shadow-raised">
                  <IconCheck className="size-3.5" />
                </span>
              )}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
