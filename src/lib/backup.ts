import type { Label, QrCard, Settings } from './types'

const day = 86_400_000

export interface Backup {
  exportedAt: number
  primaryId: string | null
  openPrimary: boolean
  cards: QrCard[]
}

export class BackupError extends Error {}

function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let out = ''
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(out)
}

function fromBase64(text: string): ArrayBuffer {
  const raw = atob(text)
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return bytes.buffer
}

export function serialize(cards: QrCard[], settings: Settings, now = Date.now()): string {
  return JSON.stringify({
    app: 'DompetQR',
    version: 1,
    exportedAt: now,
    primaryId: settings.primaryId,
    openPrimary: settings.openPrimary,
    cards: cards.map((c) => ({ ...c, image: toBase64(c.image), art: c.art && toBase64(c.art) })),
  })
}

export function backupFile(cards: QrCard[], settings: Settings, now = Date.now()): File {
  const d = new Date(now)
  const stamp = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
  return new File([serialize(cards, settings, now)], `dompetqr-backup-${stamp}.json`, { type: 'application/json' })
}

const imageTypes = ['image/png', 'image/jpeg', 'image/webp']

export function parseBackup(text: string): Backup {
  let raw: any
  try {
    raw = JSON.parse(text)
  } catch {
    throw new BackupError('Fail ini bukan backup DompetQR. Pilih fail yang bernama dompetqr-backup.')
  }
  if (raw?.app !== 'DompetQR' || !Array.isArray(raw.cards)) {
    throw new BackupError('Fail ini bukan backup DompetQR. Pilih fail yang bernama dompetqr-backup.')
  }
  if (raw.version !== 1) {
    throw new BackupError('Backup ini dibuat oleh versi app yang lebih baharu. Kemas kini app dahulu.')
  }
  const seen = new Set<string>()
  const cards = raw.cards.map((c: any, order: number): QrCard => {
    const ok =
      typeof c?.id === 'string' && c.id && !seen.has(c.id) &&
      typeof c.bank === 'string' && typeof c.owner === 'string' &&
      /^#[0-9a-f]{6}$/i.test(c.color) && imageTypes.includes(c.imageType) &&
      typeof c.image === 'string' && c.image.length > 0
    if (!ok) throw new BackupError('Fail backup ini rosak. Tiada apa-apa diubah dalam dompet anda.')
    seen.add(c.id)
    let image: ArrayBuffer
    let art: ArrayBuffer | undefined
    try {
      image = fromBase64(c.image)
      if (c.art !== undefined) {
        if (typeof c.art !== 'string' || !c.art || !imageTypes.includes(c.artType)) throw new Error('art')
        art = fromBase64(c.art)
      }
    } catch {
      throw new BackupError('Fail backup ini rosak. Tiada apa-apa diubah dalam dompet anda.')
    }
    const label: Label = c.label === 'bisnes' ? 'bisnes' : 'peribadi'
    const time = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
    return {
      id: c.id, bank: c.bank, color: c.color, owner: c.owner, label, image, imageType: c.imageType,
      readable: c.readable === true, order, createdAt: time(c.createdAt), updatedAt: time(c.updatedAt),
      ...(art && { art, artType: c.artType }),
    }
  })
  return {
    exportedAt: typeof raw.exportedAt === 'number' ? raw.exportedAt : Date.now(),
    primaryId: typeof raw.primaryId === 'string' ? raw.primaryId : null,
    openPrimary: raw.openPrimary === true,
    cards,
  }
}

/** Ingatkan hanya jika ada perubahan yang belum masuk backup. Backup pertama diingatkan lebih awal. */
export function backupDue(s: Settings, cardCount: number, now = Date.now()): boolean {
  if (!s.backupEveryDays || cardCount === 0 || s.dirtySince === null) return false
  if (s.snoozedUntil !== null && now < s.snoozedUntil) return false
  if (s.lastBackupAt === null) return now - s.dirtySince >= Math.min(1, s.backupEveryDays) * day
  return now - s.lastBackupAt >= s.backupEveryDays * day
}

export const snoozeUntil = (now = Date.now()) => now + 3 * day
