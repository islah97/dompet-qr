export type Label = 'peribadi' | 'bisnes'
export type ThemeChoice = 'sistem' | 'terang' | 'gelap'

export interface QrCard {
  id: string
  bank: string
  color: string
  owner: string
  label: Label
  /** Disimpan sebagai ArrayBuffer kerana Blob dalam IndexedDB tidak stabil pada sesetengah versi iOS. */
  image: ArrayBuffer
  imageType: string
  /** Sama ada kod QR berjaya dibaca semasa gambar disimpan. */
  readable: boolean
  /** Gambar muka kad pilihan pengguna. Tidak pernah dimasukkan dalam kad kongsi. */
  art?: ArrayBuffer
  artType?: string
  order: number
  createdAt: number
  updatedAt: number
}

export interface Settings {
  primaryId: string | null
  openPrimary: boolean
  theme: ThemeChoice
  /** Selang peringatan backup dalam hari. 0 = tiada peringatan. */
  backupEveryDays: number
  lastBackupAt: number | null
  /** Masa perubahan pertama yang belum masuk backup. */
  dirtySince: number | null
  snoozedUntil: number | null
}

export const defaultSettings: Settings = {
  primaryId: null,
  openPrimary: false,
  theme: 'sistem',
  backupEveryDays: 30,
  lastBackupAt: null,
  dirtySince: null,
  snoozedUntil: null,
}

export const labelText: Record<Label, string> = { peribadi: 'Peribadi', bisnes: 'Bisnes' }
