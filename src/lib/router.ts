import { useSyncExternalStore } from 'react'

/**
 * Laluan guna hash supaya butang Back Android menutup skrin semasa, bukan app,
 * dan GitHub Pages tidak perlu konfigurasi tambahan.
 */
export type Route =
  | { name: 'home' | 'tambah' | 'tetapan' | 'pasang' | 'susun' }
  | { name: 'qr'; id: string; over?: 'kongsi' | 'edit' }
  | { name: 'kongsi' | 'edit'; id: string }

export function parse(hash: string): Route {
  const [name, id, over] = hash.replace(/^#\/?/, '').split('/')
  if (name === 'qr' && id) {
    return { name, id: decodeURIComponent(id), over: over === 'kongsi' || over === 'edit' ? over : undefined }
  }
  if ((name === 'kongsi' || name === 'edit') && id) return { name, id: decodeURIComponent(id) }
  if (name === 'tambah' || name === 'tetapan' || name === 'pasang' || name === 'susun') return { name }
  return { name: 'home' }
}

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
if (typeof window !== 'undefined') addEventListener('popstate', emit)

const depth = (): number => history.state?.depth ?? 0

export function go(path: string) {
  history.pushState({ depth: depth() + 1 }, '', `#/${path}`)
  emit()
}

export function replace(path: string) {
  history.replaceState({ depth: depth() }, '', `#/${path}`)
  emit()
}

export function back() {
  if (depth() > 0) history.back()
  else replace('')
}

export function goHome() {
  if (depth() > 0) history.go(-depth())
  else replace('')
}

export function useRoute(): Route {
  const hash = useSyncExternalStore((l) => {
    listeners.add(l)
    return () => listeners.delete(l)
  }, () => location.hash)
  return parse(hash)
}
