import './ThemeSwitch.css'

import { useState } from 'react'

import a32 from '../assets/tema/acordado-32.webp'
import a64 from '../assets/tema/acordado-64.webp'
import { setTheme, useTheme } from '../lib/theme'

/**
 * O gatinho dormindo entra sozinho quando existir (npm run tema:dormindo -- arquivo.png grava
 * src/assets/tema/dormindo-32/64). Até lá, o tema escuro mostra o acordado com uma luinha.
 */
const DORMINDO = import.meta.glob<string>('../assets/tema/dormindo-*.{webp,png}', { eager: true, import: 'default', query: '?url' })
function arquivo(lado: 32 | 64): string | undefined {
  return Object.entries(DORMINDO).find(([caminho]) => caminho.includes(`dormindo-${lado}.`))?.[1]
}
const D32 = arquivo(32)
const D64 = arquivo(64)
const TEM_GATINHO_DORMINDO = Boolean(D32 && D64)

function Gatinho({ p, g, visivel }: { p: string; g: string; visivel: boolean }) {
  return (
    <img
      src={p}
      srcSet={`${p} 32w, ${g} 64w`}
      sizes="24px"
      width={24}
      height={24}
      alt=""
      draggable={false}
      className={`ts-face absolute inset-0.5 size-6 select-none ${visivel ? 'opacity-100' : 'opacity-0'}`}
    />
  )
}

/**
 * Interruptor do tema: o gatinho na bolinha, acordado no claro e dormindo no escuro, sobre um
 * céu (dia com nuvens, noite com estrelas). É um botão com role="switch" (Espaço e Enter trocam;
 * leitor de tela: "Tema escuro, ligado"). A animação está em ThemeSwitch.css.
 */
export function ThemeSwitch() {
  const { resolved } = useTheme()
  const escuro = resolved === 'dark'
  // só anima a troca depois de um clique (abrir a página não gira o gatinho)
  const [mexeu, setMexeu] = useState(false)
  return (
    <button
      type="button"
      role="switch"
      aria-checked={escuro}
      aria-label="Tema escuro"
      title={escuro ? 'Tema escuro' : 'Tema claro'}
      data-mexeu={mexeu || undefined}
      onClick={() => {
        setMexeu(true)
        setTheme(escuro ? 'light' : 'dark')
      }}
      className="ts hit-44"
    >
      <span aria-hidden className="ts-ceu ts-ceu-dia" />
      <span aria-hidden className="ts-ceu ts-ceu-noite" />
      <span aria-hidden className="ts-nuvem ts-nuvem-1" />
      <span aria-hidden className="ts-nuvem ts-nuvem-2" />
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} aria-hidden className={`ts-estrela ts-e${n}`}>
          <span className="ts-estrela-in" />
        </span>
      ))}
      <span aria-hidden className="ts-bola">
        <span className="ts-pulo">
          <span className="ts-gato">
            <Gatinho p={a32} g={a64} visivel={!escuro || !TEM_GATINHO_DORMINDO} />
            {D32 && D64 ? (
              <Gatinho p={D32} g={D64} visivel={escuro} />
            ) : (
              // luinha crescente: "o gatinho foi dormir" (some quando a imagem dormindo existir)
              <svg
                viewBox="0 0 24 24"
                className={`ts-face absolute -top-1 -right-1 size-3.5 fill-mascot-coin ${escuro ? 'opacity-100' : 'opacity-0'}`}
              >
                <path d="M14.5 2.5a9.5 9.5 0 1 0 7 15.6A8 8 0 0 1 14.5 2.5Z" />
              </svg>
            )}
          </span>
        </span>
        <span className="ts-brilho" />
        <span className="ts-z">z</span>
      </span>
    </button>
  )
}
