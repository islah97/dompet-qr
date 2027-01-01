export interface Bank {
  name: string
  initials: string
  color: string
  kind: 'bank' | 'ewallet'
}

// Warna hanya untuk membezakan kad. Tiada logo atau aset rasmi digunakan.
export const banks: Bank[] = [
  { name: 'Maybank', initials: 'MB', color: '#FFC83D', kind: 'bank' },
  { name: 'CIMB Bank', initials: 'CB', color: '#B5162B', kind: 'bank' },
  { name: 'Public Bank', initials: 'PB', color: '#D8323F', kind: 'bank' },
  { name: 'RHB Bank', initials: 'RHB', color: '#1274BC', kind: 'bank' },
  { name: 'Hong Leong Bank', initials: 'HL', color: '#123A7A', kind: 'bank' },
  { name: 'AmBank', initials: 'AM', color: '#D63A25', kind: 'bank' },
  { name: 'Bank Islam', initials: 'BI', color: '#A3123F', kind: 'bank' },
  { name: 'Bank Rakyat', initials: 'BR', color: '#F08A24', kind: 'bank' },
  { name: 'BSN', initials: 'BSN', color: '#0B7782', kind: 'bank' },
  { name: 'Affin Bank', initials: 'AF', color: '#1B5FAA', kind: 'bank' },
  { name: 'Alliance Bank', initials: 'AL', color: '#2B4C9B', kind: 'bank' },
  { name: 'Bank Muamalat', initials: 'BM', color: '#E2702A', kind: 'bank' },
  { name: 'Agrobank', initials: 'AG', color: '#2F7D3B', kind: 'bank' },
  { name: 'MBSB Bank', initials: 'MBS', color: '#8A2C6B', kind: 'bank' },
  { name: 'OCBC Bank', initials: 'OC', color: '#D9261C', kind: 'bank' },
  { name: 'UOB', initials: 'UOB', color: '#17336B', kind: 'bank' },
  { name: 'HSBC', initials: 'HS', color: '#C5101A', kind: 'bank' },
  { name: 'Standard Chartered', initials: 'SC', color: '#197A4F', kind: 'bank' },
  { name: 'GXBank', initials: 'GX', color: '#6A35D0', kind: 'bank' },
  { name: 'AEON Bank', initials: 'AE', color: '#B0258C', kind: 'bank' },
  { name: 'Ryt Bank', initials: 'RY', color: '#2E4BE0', kind: 'bank' },
  { name: "Touch 'n Go eWallet", initials: 'TNG', color: '#0F5EC4', kind: 'ewallet' },
  { name: 'GrabPay', initials: 'GP', color: '#078040', kind: 'ewallet' },
  { name: 'ShopeePay', initials: 'SP', color: '#D2451F', kind: 'ewallet' },
  { name: 'Boost', initials: 'BO', color: '#DE2A46', kind: 'ewallet' },
  { name: 'MAE', initials: 'MAE', color: '#F7B918', kind: 'ewallet' },
  { name: 'BigPay', initials: 'BP', color: '#0C7BAE', kind: 'ewallet' },
  { name: 'Setel', initials: 'SE', color: '#0B7F72', kind: 'ewallet' },
]

export const swatches = [
  '#7B1E4E', '#B5162B', '#E2702A', '#FFC83D', '#2F7D3B',
  '#0B7F72', '#1274BC', '#123A7A', '#6A35D0', '#4A4350',
]

export function findBank(name: string): Bank | undefined {
  const key = name.trim().toLowerCase()
  return banks.find((b) => b.name.toLowerCase() === key)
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
