import { useEffect } from 'react'
import type { ThemeChoice } from './types'

/** `bar` mewarnakan bar status telefon supaya bersambung dengan skrin semasa. */
export function useTheme(choice: ThemeChoice, ready: boolean, bar?: string) {
  useEffect(() => {
    if (!ready) return
    const media = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = choice === 'gelap' || (choice === 'sistem' && media.matches)
      document.documentElement.dataset.theme = dark ? 'gelap' : 'terang'
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', bar ?? (dark ? '#1b1219' : '#f2eef3'))
    }
    try {
      localStorage.setItem('dompetqr-tema', choice)
    } catch {
      // Tanpa localStorage, tema masih dibaca daripada IndexedDB.
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [choice, ready, bar])
}
