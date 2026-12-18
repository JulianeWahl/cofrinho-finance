import { useSyncExternalStore } from 'react'

/**
 * "Esconder valores": quando ligado, todo dinheiro do app aparece como "R$ ••••".
 * Estado global (não é React) para o formatMoney também poder respeitar;
 * fica salvo neste navegador.
 */
const CHAVE = 'cf.valores.ocultos'

function ler(): boolean {
  try {
    return localStorage.getItem(CHAVE) === '1'
  } catch {
    return false
  }
}

let ocultos = ler()
const ouvintes = new Set<() => void>()

export function valuesHidden(): boolean {
  return ocultos
}

export function setValuesHidden(v: boolean) {
  if (v === ocultos) return
  ocultos = v
  try {
    localStorage.setItem(CHAVE, v ? '1' : '0')
  } catch {
    /* armazenamento indisponível: vale só nesta aba */
  }
  ouvintes.forEach((cb) => cb())
}

function subscribe(cb: () => void) {
  ouvintes.add(cb)
  return () => ouvintes.delete(cb)
}

/** [ocultos, alternar]. Quem usa re-renderiza quando muda. */
export function useValuesHidden(): [boolean, (v: boolean) => void] {
  return [useSyncExternalStore(subscribe, valuesHidden), setValuesHidden]
}

/** Só para testes: relê o armazenamento. */
export function resetValuesHiddenForTests() {
  ocultos = ler()
}
