/**
 * Guarda do design system: lê o código e falha se alguém voltar a usar cor solta,
 * classe arbitrária, !important, tamanho de texto fora da escala, nome de cor antigo
 * ou style inline sem valor dinâmico. Cores e escalas moram só em src/index.css.
 */
import { describe, expect, it } from 'vitest'

// o Vite entrega o texto de cada arquivo (sem precisar do fs do Node)
const fontes = import.meta.glob<string>(['../**/*.{ts,tsx,css}', '!../**/*.test.{ts,tsx}', '!../test/**'], {
  query: '?raw',
  import: 'default',
  eager: true,
})
const codigo = Object.entries(fontes).map(([caminho, texto]) => ({ arquivo: caminho.replace(/^\.\.\//, ''), texto }))

/** Exceções conscientes, com o motivo (arquivo → trecho exato permitido). */
const PERMITIDO: Record<string, string[]> = {
}

type Achado = string
function procurar(re: RegExp, filtro: (arquivo: string) => boolean = () => true): Achado[] {
  const achados: Achado[] = []
  for (const { arquivo, texto } of codigo) {
    if (!filtro(arquivo)) continue
    texto.split('\n').forEach((linha, i) => {
      for (const m of linha.matchAll(re)) {
        if (PERMITIDO[arquivo]?.some((ok) => linha.includes(ok) && ok.includes(m[0]))) continue
        achados.push(`${arquivo}:${i + 1}  ${m[0]}`)
      }
    })
  }
  return achados
}

const foraDoTema = (a: string) => a !== 'index.css'

const HTML_CRU = /dangerouslySetInnerHTML|\.(?:inner|outer)HTML\s*=|insertAdjacentHTML|document\.write/g

describe('guarda do design system', () => {
  it('encontra o código (sanidade)', () => {
    expect(codigo.length).toBeGreaterThan(50)
    expect(codigo.some((c) => c.arquivo === 'components/ui/Button.tsx')).toBe(true)
  })

  it('sem cor hex fora de index.css', () => {
    // #abc, #aabbcc, #aabbccdd — mas não rotas (#/panorama) nem âncoras
    expect(procurar(/(?<![&\w/])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b(?![/\w-])/g, foraDoTema)).toEqual([])
  })

  it('sem rgb()/hsl()/oklch() fora de index.css', () => {
    expect(procurar(/\b(?:rgba?|hsla?|oklch|oklab|hwb)\(/g, foraDoTema)).toEqual([])
  })

  it('sem classe arbitrária do Tailwind (ex.: w-[13px], bg-[#fff])', () => {
    expect(procurar(/(?<![\w$])[a-z][\w:-]*-\[[^\]\s]+\]/g, (a) => a.endsWith('.tsx'))).toEqual([])
  })

  it('sem !important (nem o atalho ! do Tailwind)', () => {
    expect(procurar(/!important/g)).toEqual([])
    expect(procurar(/(?<=className=["'`{][^"'`]*\s?)![a-z][\w-]*/g, (a) => a.endsWith('.tsx'))).toEqual([])
  })

  it('tamanho de texto só da nossa escala (sem text-xs/sm/base/lg/xl…)', () => {
    expect(procurar(/(?<![\w-])text-(?:xs|sm|base|lg|xl|[2-9]xl)\b/g, (a) => a.endsWith('.tsx'))).toEqual([])
  })

  it('sem nome de cor antigo (ink, muted, faint, line, surface-2, brand-strong)', () => {
    const util = '(?:bg|text|border|ring|fill|stroke|divide|outline|from|via|to|shadow|decoration|placeholder|accent|caret)'
    const antigo = new RegExp(`(?<![\\w-])${util}-(?:ink|muted|faint|line|surface-2|brand-strong)(?![\\w-])`, 'g')
    expect(procurar(antigo)).toEqual([])
    expect(procurar(/var\(--(?:ink|muted|faint|line|surface-2|brand|brand-strong)\)/g)).toEqual([])
  })

  it('style inline só com valor dinâmico', () => {
    const estaticos: string[] = []
    for (const { arquivo, texto } of codigo) {
      if (!arquivo.endsWith('.tsx')) continue
      for (const m of texto.matchAll(/style=\{\{([^}]*)\}\}/g)) {
        const sobra = m[1]
          .replace(/'[^']*'|"[^"]*"/g, '')
          .replace(/\b[\w-]+\s*:/g, '')
          .replace(/\b\d+(\.\d+)?\b/g, '')
        if (!/[A-Za-z_$]/.test(sobra)) estaticos.push(`${arquivo}: style={{${m[1].trim()}}}`)
      }
    }
    expect(estaticos).toEqual([])
  })

  it('sem travessão "—" em texto de tela (comentários podem)', () => {
    const achados: string[] = []
    for (const { arquivo, texto } of codigo) {
      if (!arquivo.endsWith('.tsx') && !arquivo.endsWith('.ts')) continue
      texto.split('\n').forEach((linha, i) => {
        const semComentario = linha.replace(/\/\/.*$/, '').replace(/\{?\/\*.*?\*\/\}?/g, '')
        if (/^\s*(\*|\/\*)/.test(linha)) return
        if (semComentario.includes('—')) achados.push(`${arquivo}:${i + 1}`)
      })
    }
    expect(achados).toEqual([])
  })

  it('sem plural de mentira "(s)" em texto de tela (ex.: "2 gasto(s)")', () => {
    expect(procurar(/['"`][^'"`]*?[a-zà-ú]\((?:s|es|ns|is)\)/g, (a) => a.endsWith('.ts') || a.endsWith('.tsx'))).toEqual([])
  })

  it('texto de quem usa sempre vira texto: sem HTML cru (dangerouslySetInnerHTML, innerHTML…)', () => {
    // descrições, nomes e o que vem do banco ou do OFX passam pelo React como texto; um <script>
    // digitado aparece escrito na tela. HTML cru abriria espaço para XSS (docs/limites.md)
    expect(procurar(HTML_CRU)).toEqual([])
  })

  it('a própria guarda pega os casos ruins', () => {
    expect('<p dangerouslySetInnerHTML={{ __html: d }} />'.match(HTML_CRU)).toEqual(['dangerouslySetInnerHTML'])
    expect('el.innerHTML = d; el.insertAdjacentHTML("x", d)'.match(HTML_CRU)).toEqual(['.innerHTML =', 'insertAdjacentHTML'])
    expect('el.textContent = d'.match(HTML_CRU)).toBeNull()
    const ruim = 'className="w-[13px] text-sm bg-[#fff] text-ink" style={{ color: "red" }}'
    expect(ruim.match(/(?<![\w$])[a-z][\w:-]*-\[[^\]\s]+\]/g)).toEqual(['w-[13px]', 'bg-[#fff]'])
    expect(ruim.match(/(?<![\w-])text-(?:xs|sm|base|lg|xl|[2-9]xl)\b/g)).toEqual(['text-sm'])
    expect('#ff6fa3 #/panorama &#123;'.match(/(?<![&\w/])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b(?![/\w-])/g)).toEqual(['#ff6fa3'])
    const plural = /['"`][^'"`]*?[a-zà-ú]\((?:s|es|ns|is)\)/g
    expect('`${n} gasto(s)`'.match(plural)).toEqual(['`${n} gasto(s)'])
    expect('const n = /x/.test(s)'.match(plural)).toBeNull()
    expect('text-text-muted text-muted'.match(/(?<![\w-])text-muted(?![\w-])/g)).toEqual(['text-muted'])
  })
})
