import { initialsOf, logoOf } from './banks'
import { loadImage, loadUrl, makeCanvas, toBlob } from './image'
import type { QrCard } from './types'
import { paintWeave, textOn, weaveFor } from './weave'

const family = '"Mona Sans Variable", system-ui, sans-serif'

export const cardBlob = (c: Pick<QrCard, 'image' | 'imageType'>) => new Blob([c.image], { type: c.imageType })

export function fileName(card: QrCard, ext: string): string {
  const slug = `${card.bank}-${card.owner}`
    .normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_-]+/g, '-').toLowerCase().slice(0, 60)
  return `qr-${slug || 'bayaran'}.${ext}`
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > width) {
      lines.push(line)
      line = word
    } else line = next
  }
  return [...lines, line]
}

/** Kecilkan teks sehingga muat; potong dengan elipsis sebagai pilihan terakhir. */
function fitText(ctx: CanvasRenderingContext2D, text: string, width: number, maxLines: number, from: number, to: number, weight: number) {
  for (let size = from; ; size -= 4) {
    ctx.font = `${weight} ${size}px ${family}`
    const lines = wrap(ctx, text, width)
    const fits = lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= width)
    if (fits) return { size, lines }
    if (size - 4 < to) {
      const kept = lines.slice(0, maxLines).map((l, i) => {
        let t = i === maxLines - 1 && lines.length > maxLines ? `${l}…` : l
        while (t.length > 2 && ctx.measureText(t).width > width) t = `${t.replace(/…$/, '').slice(0, -1)}…`
        return t
      })
      return { size, lines: kept }
    }
  }
}

/**
 * Kad kongsi: gambar QR asal diletak di atas panel putih tanpa diubah
 * (hanya diskala), dengan nama dan bank di bawahnya.
 */
export async function renderShareCard(card: QrCard): Promise<HTMLCanvasElement> {
  await Promise.allSettled([500, 800].map((w) => document.fonts.load(`${w} 40px "Mona Sans Variable"`)))
  const img = await loadImage(cardBlob(card))
  const W = 1080
  const margin = 56
  const inner = W - margin * 2
  // Gambar penuh sudah ada bingkai dan nama sendiri, jadi ia diberi ruang lebih besar.
  const pad = card.framed ? 32 : 64
  const tallest = card.framed ? 1.5 : 1.25
  const qr = inner - pad * 2

  const ratio = img.naturalHeight / img.naturalWidth
  const qw = ratio > tallest ? (qr * tallest) / ratio : qr
  const qh = qw * ratio

  const [, measure] = makeCanvas(1, 1)
  const name = fitText(measure, card.owner, qr, 2, 68, 40, 800)
  const head = 168
  const panel = card.framed ? qh + pad * 2 : pad + qh + 48 + name.lines.length * name.size * 1.16 + 62 + pad - 12
  const H = Math.round(head + panel + margin)

  const [canvas, ctx] = makeCanvas(W, H)
  ctx.fillStyle = card.color
  ctx.fillRect(0, 0, W, H)
  paintWeave(ctx, weaveFor(card.bank, card.color), W, H, 2.4)

  ctx.fillStyle = textOn(card.color)
  ctx.textBaseline = 'middle'
  const logo = logoOf(card.bank)
  const art = logo && (await loadUrl(logo).catch(() => null))
  let markWidth = 112
  if (art) {
    ctx.save()
    ctx.beginPath()
    if (ctx.roundRect) ctx.roundRect(margin, (head - 112) / 2, 112, 112, 25)
    else ctx.rect(margin, (head - 112) / 2, 112, 112)
    ctx.clip()
    ctx.drawImage(art, margin, (head - 112) / 2, 112, 112)
    ctx.restore()
  } else {
    const mark = initialsOf(card.bank)
    ctx.font = `800 72px ${family}`
    ctx.fillText(mark, margin + 8, head / 2 + 6)
    markWidth = ctx.measureText(mark).width + 8
  }
  const textX = margin + markWidth + 28
  const room = W - margin - textX
  if (card.framed) {
    const owner = fitText(ctx, card.owner, room, 1, 44, 28, 800)
    ctx.fillText(owner.lines[0], textX, head / 2 - 18)
    const bank = fitText(ctx, card.bank, room, 1, 34, 24, 500)
    ctx.fillText(bank.lines[0], textX, head / 2 + 32)
  } else {
    const bank = fitText(ctx, card.bank, room, 1, 44, 28, 600)
    ctx.fillText(bank.lines[0], textX, head / 2 + 8)
  }

  ctx.fillStyle = '#fff'
  ctx.beginPath()
  if (ctx.roundRect) ctx.roundRect(margin, head, inner, panel, 44)
  else ctx.rect(margin, head, inner, panel)
  ctx.fill()
  ctx.drawImage(img, (W - qw) / 2, head + pad, qw, qh)
  if (card.framed) return canvas

  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#25131f'
  ctx.font = `800 ${name.size}px ${family}`
  let y = head + pad + qh + 48 + name.size * 0.86
  for (const line of name.lines) {
    ctx.fillText(line, W / 2, y)
    y += name.size * 1.16
  }
  ctx.fillStyle = '#6e5a68'
  ctx.font = `500 34px ${family}`
  ctx.fillText('Imbas untuk bayar', W / 2, y + 6)
  return canvas
}

export async function shareCardFile(card: QrCard): Promise<File> {
  const blob = await toBlob(await renderShareCard(card), 'image/png')
  return new File([blob], fileName(card, 'png'), { type: 'image/png' })
}

export function plainFile(card: QrCard): File {
  const ext = card.imageType === 'image/jpeg' ? 'jpg' : card.imageType === 'image/webp' ? 'webp' : 'png'
  return new File([card.image], fileName(card, ext), { type: card.imageType })
}
