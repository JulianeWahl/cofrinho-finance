/** Classes de botão: usadas pelo Button e por <a> com cara de botão. */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-quiet'
export type ButtonSize = 'sm' | 'md' | 'lg'

export const variants: Record<ButtonVariant, string> = {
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
