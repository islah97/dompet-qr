import { makeCanvas, toBlob, type Rect } from './image'

/** Nisbah kad bank sebenar (ISO/IEC 7810 ID-1: 85.60 x 53.98 mm). */
export const cardRatio = 85.6 / 53.98

const artWidth = 1200
/** Di bawah lebar ini gambar mula nampak kabur pada skrin telefon. */
export const sharpWidth = 600

/**
 * Cari kad dalam screenshot: kawasan bersambung terbesar yang berbeza daripada
 * warna latar halaman dan berbentuk seperti kad. Pulangkan null jika tidak pasti.
 */
export function findCard(data: Uint8ClampedArray, width: number, height: number): Rect | null {
  const size = width * height
  const counts = new Map<number, number>()
  const key = (i: number) => ((data[i * 4] >> 4) << 8) | ((data[i * 4 + 1] >> 4) << 4) | (data[i * 4 + 2] >> 4)
  for (let i = 0; i < size; i++) counts.set(key(i), (counts.get(key(i)) ?? 0) + 1)
  const common = [...counts].sort((a, b) => b[1] - a[1])[0][0]
  const back = [(common >> 8) * 16 + 8, ((common >> 4) & 15) * 16 + 8, (common & 15) * 16 + 8]
  const differs = (i: number) =>
    Math.max(
      Math.abs(data[i * 4] - back[0]),
      Math.abs(data[i * 4 + 1] - back[1]),
      Math.abs(data[i * 4 + 2] - back[2]),
    ) > 22

  const seen = new Uint8Array(size)
  const stack = new Int32Array(size)
  let best: Rect | null = null
  let bestArea = size * 0.04
  for (let start = 0; start < size; start++) {
    if (seen[start] || !differs(start)) continue
    seen[start] = 1
    stack[0] = start
    let top = 1
    let x0 = width, y0 = height, x1 = 0, y1 = 0
    while (top) {
      const i = stack[--top]
      const x = i % width
      const y = (i - x) / width
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      y0 = Math.min(y0, y)
      y1 = Math.max(y1, y)
      for (const n of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
        if (n >= 0 && n < size && !seen[n] && differs(n)) {
          seen[n] = 1
          stack[top++] = n
        }
      }
    }
    const w = x1 - x0 + 1
    const h = y1 - y0 + 1
    const ratio = w / h
    if (w * h > bestArea && ratio > cardRatio * 0.92 && ratio < cardRatio * 1.08) {
      bestArea = w * h
      best = { x: x0 / width, y: y0 / height, w: w / width, h: h / height }
    }
  }
  // Gambar yang memang berbentuk kad mungkin ialah kad itu sendiri (biasa bagi gambar dari Google).
  // Bentuk kecil di dalamnya hanyalah corak kad, melainkan latarnya jelas latar kosong.
  const shape = width / height / cardRatio
  if (best && shape > 0.88 && shape < 1.12 && bestArea < size * 0.5) {
    const plain = Math.max(...back) - Math.min(...back) < 30
    let outside = 0
    for (let i = 0; i < size; i++) {
      const x = (i % width) / width
      const y = Math.floor(i / width) / height
      if (differs(i) && (x < best.x || x > best.x + best.w || y < best.y || y > best.y + best.h)) outside++
    }
    if (!plain || outside > size * 0.03) return null
  }
  return best
}

export function detectCard(source: HTMLCanvasElement): Rect | null {
  const scale = Math.min(1, 360 / Math.max(source.width, source.height))
  const [canvas, ctx] = makeCanvas(source.width * scale, source.height * scale)
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  return findCard(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)
}

/** Bingkai potongan dalam piksel sumber. `zoom` 1 = bingkai sebesar mungkin. */
export interface Frame {
  zoom: number
  cx: number
  cy: number
}

export const maxZoom = 8

export function frameRect(frame: Frame, width: number, height: number) {
  const zoom = Math.min(maxZoom, Math.max(1, frame.zoom))
  const w = Math.min(width, height * cardRatio) / zoom
  const h = w / cardRatio
  const x = Math.min(width - w, Math.max(0, frame.cx - w / 2))
  const y = Math.min(height - h, Math.max(0, frame.cy - h / 2))
  return { x, y, w, h, zoom }
}

export async function renderArt(source: HTMLCanvasElement, frame: Frame): Promise<{ blob: Blob; color: string }> {
  const r = frameRect(frame, source.width, source.height)
  // Jangan besarkan gambar kecil; ia hanya menambah saiz fail tanpa menambah ketajaman.
  const width = Math.min(artWidth, Math.round(r.w))
  const [canvas, ctx] = makeCanvas(width, width / cardRatio)
  ctx.drawImage(source, r.x, r.y, r.w, r.h, 0, 0, canvas.width, canvas.height)
  return { blob: await toBlob(canvas, 'image/jpeg', 0.92), color: averageColor(canvas) }
}

/** Warna purata gambar, digunakan untuk kad kongsi dan animasi. */
function averageColor(source: HTMLCanvasElement): string {
  const [, ctx] = makeCanvas(1, 1)
  ctx.drawImage(source, 0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase()
}
