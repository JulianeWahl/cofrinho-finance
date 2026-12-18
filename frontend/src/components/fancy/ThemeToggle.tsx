/*
 * From Uiverse.io by RiccardoRapelli - https://uiverse.io/RiccardoRapelli/jolly-chicken-91
 * MIT License, Copyright (c) RiccardoRapelli (Riccardo Rapelli)
 */
import './ThemeToggle.css'

import { setTheme, useTheme } from '../../lib/theme'

const STAR = 'M 0 10 C 10 10,10 10 ,0 10 C 10 10 , 10 10 , 10 20 C 10 10 , 10 10 , 20 10 C 10 10 , 10 10 , 10 0 C 10 10,10 10 ,0 10 Z'

function Circle({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden>
      <circle cx="50" cy="50" r="50" />
    </svg>
  )
}

/** Sol (claro) ↔ lua com estrelas (escuro). Ligado = escuro. */
export function ThemeToggle() {
  const { resolved } = useTheme()
  const dark = resolved === 'dark'
  return (
    <label className="cf-theme-switch" title={dark ? 'Tema escuro' : 'Tema claro'}>
      <input
        className="cf-theme-input"
        type="checkbox"
        role="switch"
        aria-label="Tema escuro"
        checked={dark}
        onChange={(e) => setTheme(e.target.checked ? 'dark' : 'light')}
      />
      <div className="cf-theme-slider">
        <div className="cf-theme-sun-moon">
          <Circle className="cf-theme-moon-dot cf-theme-moon-dot-1" />
          <Circle className="cf-theme-moon-dot cf-theme-moon-dot-2" />
          <Circle className="cf-theme-moon-dot cf-theme-moon-dot-3" />
          <Circle className="cf-theme-light-ray-1" />
          <Circle className="cf-theme-light-ray-2" />
          <Circle className="cf-theme-light-ray-3" />
          <Circle className="cf-theme-cloud-dark cf-theme-cloud-1" />
          <Circle className="cf-theme-cloud-dark cf-theme-cloud-2" />
          <Circle className="cf-theme-cloud-dark cf-theme-cloud-3" />
          <Circle className="cf-theme-cloud-light cf-theme-cloud-4" />
          <Circle className="cf-theme-cloud-light cf-theme-cloud-5" />
          <Circle className="cf-theme-cloud-light cf-theme-cloud-6" />
        </div>
        <div className="cf-theme-stars">
          {[1, 2, 3, 4].map((n) => (
            <svg key={n} className={`cf-theme-star cf-theme-star-${n}`} viewBox="0 0 20 20" aria-hidden>
              <path d={STAR} />
            </svg>
          ))}
        </div>
      </div>
    </label>
  )
}
