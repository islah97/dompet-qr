export interface MessageInput {
  owner: string
  bank: string
  amount?: string
  reference?: string
}

/** "1,250.5" -> "RM1,250.50". Pulangkan kosong jika bukan jumlah yang sah. */
export function formatAmount(input = ''): string {
  const clean = input.replace(/rm|,|\s/gi, '')
  if (!/^\d+(\.\d{0,2})?$/.test(clean)) return ''
  const value = Number(clean)
  if (value <= 0) return ''
  return `RM${value.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function buildMessage({ owner, bank, amount, reference }: MessageInput): string {
  const lines = [`Bayaran kepada: ${owner}`, `Bank/e-wallet: ${bank}`]
  const money = formatAmount(amount)
  if (money) lines.push(`Jumlah: ${money}`)
  if (reference?.trim()) lines.push(`Rujukan: ${reference.trim()}`)
  return `${lines.join('\n')}\n\nImbas kod QR dalam gambar untuk bayar. Semak nama penerima sebelum sahkan. Terima kasih!`
}
