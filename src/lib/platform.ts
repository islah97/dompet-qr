import { useSyncExternalStore } from 'react'

const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent

export const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
export const isAndroid = /Android/.test(ua)
/** Pelayar terbina dalam WhatsApp, Facebook, Instagram dsb. tidak boleh pasang app. */
export const isInAppBrowser =
  /FBAN|FBAV|Instagram|WhatsApp|Line\/|TikTok|musical_ly|; wv\)/.test(ua) ||
  (isIOS && /AppleWebKit/.test(ua) && !/Safari\//.test(ua) && !isStandalone())

export function isStandalone(): boolean {
  return (
    matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let installEvent: InstallPromptEvent | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function listenForInstall() {
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    installEvent = e as InstallPromptEvent
    emit()
  })
  addEventListener('appinstalled', () => {
    installEvent = null
    emit()
  })
}

export function useInstallPrompt() {
  const event = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => installEvent,
  )
  if (!event) return null
  return async () => {
    await event.prompt()
    const { outcome } = await event.userChoice
    installEvent = null
    emit()
    return outcome === 'accepted'
  }
}

export function canShareFile(file: File, text?: string): boolean {
  try {
    return !!navigator.share && !!navigator.canShare?.(text ? { files: [file], text } : { files: [file] })
  } catch {
    return false
  }
}

export function download(file: File) {
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    area.style.cssText = 'position:fixed;opacity:0'
    document.body.append(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  }
}
