import { useEffect, useState } from 'react'

/** useState que lembra o valor no localStorage (preferências do usuário neste navegador). */
export function usePersistentState<T>(key: string, initial: T): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      return raw === null ? initial : (JSON.parse(raw) as T)
    } catch {
      return initial
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* armazenamento indisponível: só não persiste */
    }
  }, [key, value])

  return [value, setValue]
}
