/**
 * Setas numa grade de `colunas` colunas com `total` itens: ←/→ um item (dá a volta),
 * ↑/↓ uma linha, Home/End primeiro e último. Devolve null para outras teclas.
 */
export function moverNaGrade(i: number, key: string, total: number, colunas: number): number | null {
  if (total <= 0) return null
  switch (key) {
    case 'ArrowRight':
      return (i + 1) % total
    case 'ArrowLeft':
      return (i - 1 + total) % total
    case 'ArrowDown':
      return i + colunas < total ? i + colunas : i
    case 'ArrowUp':
      return i - colunas >= 0 ? i - colunas : i
    case 'Home':
      return 0
    case 'End':
      return total - 1
    default:
      return null
  }
}
