import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ComponentType, SVGProps } from 'react'

import { buttonStyles, variants, type ButtonSize, type ButtonVariant } from './buttonStyles'
import { Spin } from './Feedback'

type Icon = ComponentType<SVGProps<SVGSVGElement>>

export function Button({
  variant = 'secondary',
  size = 'md',
  icon: Icon,
  loading = false,
  className = '',
  type = 'button',
  disabled,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
  /** ícone à esquerda do texto */
  icon?: Icon
  /** mostra o giro e bloqueia o clique enquanto a ação acontece */
  loading?: boolean
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonStyles(variant, className, size)}
      {...props}
    >
      {loading ? <Spin /> : Icon ? <Icon className="size-4 shrink-0" /> : null}
      {children}
    </button>
  )
}

/** Link com aparência de botão (navegação, não ação). */
export function ButtonLink({
  variant = 'secondary',
  size = 'md',
  icon: Icon,
  className = '',
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: ButtonVariant; size?: ButtonSize; icon?: Icon }) {
  return (
    <a className={buttonStyles(variant, className, size)} {...props}>
      {Icon && <Icon className="size-4 shrink-0" />}
      {children}
    </a>
  )
}

const iconSizes = {
  sm: 'hit-44 size-8',
  md: 'size-11 pointer-fine:size-9',
} as const

/** Botão só de ícone. O `label` é obrigatório: vira aria-label e dica ao passar o mouse. */
export function IconButton({
  icon: Icon,
  label,
  variant = 'ghost',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  icon: Icon
  label: string
  variant?: Extract<ButtonVariant, 'ghost' | 'secondary' | 'primary' | 'danger-quiet'>
  size?: keyof typeof iconSizes
}) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`inline-flex shrink-0 items-center justify-center rounded-full transition-colors duration-fast disabled:pointer-events-none disabled:opacity-40 ${variants[variant]} ${iconSizes[size]} ${className}`}
      {...props}
    >
      <Icon className={size === 'sm' ? 'size-4' : 'size-5'} />
    </button>
  )
}
