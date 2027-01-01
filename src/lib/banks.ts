import type { QrCard } from './types'

export interface Bank {
  name: string
  initials: string
  color: string
  kind: 'bank' | 'ewallet'
  /** Nama fail dalam src/assets/logo. Tanpa logo, huruf awal digunakan. */
  logo?: string
}

export const banks: Bank[] = [
  { name: 'Maybank', initials: 'MB', color: '#FFC83D', kind: 'bank', logo: 'maybank' },
  { name: 'CIMB Bank', initials: 'CB', color: '#B5162B', kind: 'bank', logo: 'cimb' },
  { name: 'Public Bank', initials: 'PB', color: '#D8323F', kind: 'bank', logo: 'public-bank' },
  { name: 'RHB Bank', initials: 'RHB', color: '#1274BC', kind: 'bank', logo: 'rhb' },
  { name: 'Hong Leong Bank', initials: 'HL', color: '#123A7A', kind: 'bank', logo: 'hong-leong' },
  { name: 'AmBank', initials: 'AM', color: '#D63A25', kind: 'bank', logo: 'ambank' },
  { name: 'Bank Islam', initials: 'BI', color: '#A3123F', kind: 'bank', logo: 'bank-islam' },
  { name: 'Bank Rakyat', initials: 'BR', color: '#F08A24', kind: 'bank', logo: 'bank-rakyat' },
  { name: 'BSN', initials: 'BSN', color: '#0B7782', kind: 'bank', logo: 'bsn' },
  { name: 'Affin Bank', initials: 'AF', color: '#1B5FAA', kind: 'bank', logo: 'affin' },
  { name: 'Alliance Bank', initials: 'AL', color: '#2B4C9B', kind: 'bank', logo: 'alliance' },
  { name: 'Bank Muamalat', initials: 'BM', color: '#E2702A', kind: 'bank', logo: 'muamalat' },
  { name: 'Agrobank', initials: 'AG', color: '#2F7D3B', kind: 'bank', logo: 'agrobank' },
  { name: 'MBSB Bank', initials: 'MBS', color: '#8A2C6B', kind: 'bank', logo: 'mbsb' },
  { name: 'OCBC Bank', initials: 'OC', color: '#D9261C', kind: 'bank', logo: 'ocbc' },
  { name: 'UOB', initials: 'UOB', color: '#17336B', kind: 'bank', logo: 'uob' },
  { name: 'HSBC', initials: 'HS', color: '#C5101A', kind: 'bank', logo: 'hsbc' },
  { name: 'Standard Chartered', initials: 'SC', color: '#197A4F', kind: 'bank', logo: 'standard-chartered' },
  { name: 'GXBank', initials: 'GX', color: '#6A35D0', kind: 'bank', logo: 'gxbank' },
  { name: 'AEON Bank', initials: 'AE', color: '#B0258C', kind: 'bank', logo: 'aeon' },
  { name: 'Ryt Bank', initials: 'RY', color: '#2E4BE0', kind: 'bank', logo: 'ryt' },
  { name: "Touch 'n Go eWallet", initials: 'TNG', color: '#0F5EC4', kind: 'ewallet', logo: 'tng' },
  { name: 'GrabPay', initials: 'GP', color: '#078040', kind: 'ewallet', logo: 'grabpay' },
  { name: 'ShopeePay', initials: 'SP', color: '#D2451F', kind: 'ewallet', logo: 'shopeepay' },
  { name: 'Boost', initials: 'BO', color: '#DE2A46', kind: 'ewallet', logo: 'boost' },
  { name: 'MAE', initials: 'MAE', color: '#F7B918', kind: 'ewallet', logo: 'mae' },
  { name: 'BigPay', initials: 'BP', color: '#0C7BAE', kind: 'ewallet' },
  { name: 'Setel', initials: 'SE', color: '#0B7F72', kind: 'ewallet', logo: 'setel' },
]

export const swatches = [
  '#7B1E4E', '#B5162B', '#E2702A', '#FFC83D', '#2F7D3B',
  '#0B7F72', '#1274BC', '#123A7A', '#6A35D0', '#4A4350',
]

export function findBank(name: string): Bank | undefined {
  const key = name.trim().toLowerCase()
  return banks.find((b) => b.name.toLowerCase() === key)
}

const logos = import.meta.glob<string>('../assets/logo/*.svg', { eager: true, query: '?url', import: 'default' })

/** Logo hanya untuk mengenal pasti bank; tanda dagangan milik bank masing-masing. */
export function logoOf(name: string): string | undefined {
  const logo = findBank(name)?.logo
  return logo && logos[`../assets/logo/${logo}.svg`]
}

/** Versi lama membenarkan gambar kad. Buang gambar itu dan kembalikan warna bank. */
export function withoutArt(card: QrCard): QrCard {
  if (!('art' in card)) return card
  const { art: _, artType: __, ...rest } = card as QrCard & { art?: unknown; artType?: unknown }
  return { ...rest, color: colorFor(card.bank) }
}

export function initialsOf(name: string): string {
  const known = findBank(name)
  if (known) return known.initials
  const words = name.trim().split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  if (words.length === 0) return 'QR'
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return words.slice(0, 3).map((w) => w[0]).join('').toUpperCase()
}

/** Warna tetap bagi bank yang ditaip sendiri, supaya nama sama dapat warna sama. */
export function colorFor(name: string): string {
  const known = findBank(name)
  return known ? known.color : swatches[hash(name.trim().toLowerCase()) % swatches.length]
}

export function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}
