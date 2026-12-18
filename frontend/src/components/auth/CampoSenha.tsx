import { useId, useState } from 'react'
import type { InputHTMLAttributes } from 'react'

import { medirSenha } from '../../lib/senha'
import { IconEye, IconEyeOff } from '../icons'
import { inputClass } from '../ui'

/**
 * Senha com botão de mostrar/esconder. Com `medir`, mostra a força logo abaixo
 * (barra em 4 partes + rótulo + dica), anunciada com calma ao leitor de tela.
 */
export function CampoSenha({
  label,
  value,
  onChange,
  medir,
  email,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'type'> & {
  label: string
  value: string
  onChange: (v: string) => void
  medir?: boolean
  email?: string
}) {
  const [visivel, setVisivel] = useState(false)
  const id = useId()
  const forca = medirSenha(value, email)

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-caption font-semibold text-text-muted">
        {label}
      </label>
      <div className="relative">
        <input
          {...props}
          id={id}
          type={visivel ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-describedby={medir ? `${id}-forca` : undefined}
          className={`${inputClass} w-full pr-12`}
        />
        <button
          type="button"
          onClick={() => setVisivel((v) => !v)}
          aria-label={visivel ? 'Esconder a senha' : 'Mostrar a senha'}
          aria-pressed={visivel}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-field text-text-muted transition-colors duration-fast hover:text-text"
        >
          {visivel ? <IconEyeOff className="size-4" /> : <IconEye className="size-4" />}
        </button>
      </div>
      {medir && (
        <div id={`${id}-forca`} className="space-y-1">
          <div className="grid grid-cols-4 gap-1" aria-hidden="true">
            {[1, 2, 3, 4].map((n) => (
              <span
                key={n}
                className={`h-1.5 rounded-full transition-colors duration-fast ${
                  forca.nivel >= n ? CORES[forca.nivel] : 'bg-fill'
                }`}
              />
            ))}
          </div>
          <p className="min-h-5 text-caption text-text-muted" aria-live="polite">
            {forca.nivel === 0 ? (
              'Pelo menos 8 caracteres.'
            ) : (
              <>
                <span className={`font-semibold ${TEXTOS[forca.nivel]}`}>{forca.rotulo}</span>
                {forca.dica && <span>. {forca.dica}</span>}
              </>
            )}
          </p>
        </div>
      )}
    </div>
  )
}

const CORES: Record<number, string> = { 1: 'bg-negative', 2: 'bg-warning', 3: 'bg-positive', 4: 'bg-positive' }
const TEXTOS: Record<number, string> = { 1: 'text-negative', 2: 'text-warning', 3: 'text-positive', 4: 'text-positive' }
