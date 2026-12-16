import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ComponentType, SVGProps } from 'react'

import { Spin } from './Feedback'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-quiet'
export type ButtonSize = 'sm' | 'md' | 'lg'

const variants: Record<ButtonVariant, string> = {
  primary: 'border border-transparent bg-brand text-on-brand hover:bg-brand-hover',
  secondary: 'border border-border bg-surface text-text hover:bg-fill',
  ghost: 'border border-transparent text-text-muted hover:bg-fill hover:text-text',
  danger: 'border border-transparent bg-negative text-text-inverse hover:opacity-90',
  'danger-quiet': 'border border-transparent text-negative hover:bg-negative-soft',
}

/*
 * md e lg têm 44px no toque (celular) e ficam um pouco menores com mouse;
 * sm é compacto mas ganha área de toque invisível de 44px (hit-44).
 */
const sizes: Record<ButtonSize, string> = {
  sm: 'hit-44 h-9 px-3.5 text-body',
  md: 'h-11 px-5 text-body pointer-fine:h-10 pointer-fine:px-4',
  lg: 'h-12 px-6 text-title',
}

/** Classes de botão, para usar também em <a> (links com cara de botão). */
export function buttonStyles(variant: ButtonVariant = 'secondary', extra = '', size: ButtonSize = 'md') {
  return `inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-colors duration-fast select-none disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${extra}`
}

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
