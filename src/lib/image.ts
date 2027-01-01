import type jsQRType from 'jsqr'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface Detection {
  data: string
  /** Kotak kod QR sahaja, dalam pecahan 0..1. */
  code: Rect
  /** Kotak potong yang dicadangkan: kod dengan sedikit ruang di sekeliling. */
  box: Rect
  /** Saiz satu petak kod, sebagai pecahan lebar gambar. */
  cell: number
  /** Sudut kod dalam darjah, -180..180. 0 = tegak. */
  angle: number
}

const maxSource = 2400
const maxStored = 1200

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w))
  canvas.height = Math.max(1, Math.round(h))
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas tidak tersedia')
  ctx.imageSmoothingQuality = 'high'
  return [canvas, ctx]
}

export function loadImage(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob)
  const img = new Image()
  return new Promise<HTMLImageElement>((resolve, reject) => {
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Gambar tidak dapat dibuka'))
    img.src = url
  }).finally(() => setTimeout(() => URL.revokeObjectURL(url), 10_000))
}

/** Buka gambar (orientasi EXIF diurus pelayar) di atas latar putih, saiz dihadkan. */
export async function readSource(blob: Blob): Promise<HTMLCanvasElement> {
  const img = await loadImage(blob)
  const scale = Math.min(1, maxSource / Math.max(img.naturalWidth, img.naturalHeight))
  const [canvas, ctx] = makeCanvas(img.naturalWidth * scale, img.naturalHeight * scale)
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas
}

export function rotate(source: HTMLCanvasElement, degrees: number): HTMLCanvasElement {
  const turn = ((degrees % 360) + 360) % 360
  if (turn === 0) return source
  const rad = (turn * Math.PI) / 180
  const sin = Math.abs(Math.sin(rad))
  const cos = Math.abs(Math.cos(rad))
  const [canvas, ctx] = makeCanvas(source.width * cos + source.height * sin, source.width * sin + source.height * cos)
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.rotate(rad)
  ctx.drawImage(source, -source.width / 2, -source.height / 2)
  return canvas
}

export function crop(source: HTMLCanvasElement, r: Rect): HTMLCanvasElement {
  const sw = r.w * source.width
  const sh = r.h * source.height
  const scale = Math.min(1, maxStored / Math.max(sw, sh))
  const [canvas, ctx] = makeCanvas(sw * scale, sh * scale)
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(source, r.x * source.width, r.y * source.height, sw, sh, 0, 0, canvas.width, canvas.height)
  return canvas
}

export function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Gambar gagal dijana'))), type, quality),
  )
}

/** PNG untuk kod yang tajam; JPEG hanya jika PNG terlalu besar (biasanya foto). */
export async function encode(canvas: HTMLCanvasElement): Promise<Blob> {
  const png = await toBlob(canvas, 'image/png')
  return png.size <= 900_000 ? png : toBlob(canvas, 'image/jpeg', 0.94)
}

const clamp = (v: number) => Math.min(1, Math.max(0, v))
let jsQR: typeof jsQRType | null = null

/** Cuba beberapa saiz kerana jsQR kadang gagal pada gambar terlalu besar atau terlalu kecil. */
export async function detect(source: HTMLCanvasElement): Promise<Detection | null> {
  jsQR ??= (await import('jsqr')).default
  const longest = Math.max(source.width, source.height)
  const sizes = [...new Set([800, 1400, 480].map((s) => Math.min(s, longest)))]
  for (const size of sizes) {
    const scale = size / longest
    // Jidar putih membantu kod yang dipotong terlalu rapat.
    const pad = Math.round(size * 0.05)
    const w = source.width * scale
    const h = source.height * scale
    const [canvas, ctx] = makeCanvas(w + pad * 2, h + pad * 2)
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(source, pad, pad, w, h)
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const found = jsQR(pixels.data, pixels.width, pixels.height, { inversionAttempts: 'attemptBoth' })
    if (!found || !found.data) continue
    const l = found.location
    const corners = [l.topLeftCorner, l.topRightCorner, l.bottomLeftCorner, l.bottomRightCorner]
    const xs = corners.map((p) => p.x - pad)
    const ys = corners.map((p) => p.y - pad)
    const side = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))
    const cell = side / (found.version * 4 + 17)
    const around = (gap: number): Rect => {
      const x = clamp((Math.min(...xs) - gap) / w)
      const y = clamp((Math.min(...ys) - gap) / h)
      return { x, y, w: clamp((Math.max(...xs) + gap) / w) - x, h: clamp((Math.max(...ys) + gap) / h) - y }
    }
    const tl = l.topLeftCorner
    const tr = l.topRightCorner
    return {
      data: found.data,
      code: around(0),
      box: around(cell * 1.5),
      cell: cell / w,
      angle: (Math.atan2(tr.y - tl.y, tr.x - tl.x) * 180) / Math.PI,
    }
  }
  return null
}

/** Tambah jidar putih jika ruang kosong di sekeliling kod kurang daripada 4 petak (syarat piawai QR). */
export function withQuietZone(source: HTMLCanvasElement, found: Detection): HTMLCanvasElement {
  const { code } = found
  const gap = Math.min(
    code.x * source.width, code.y * source.height,
    (1 - code.x - code.w) * source.width, (1 - code.y - code.h) * source.height,
  )
  const pad = Math.ceil(found.cell * source.width * 4 - gap)
  if (pad <= 0) return source
  const [canvas, ctx] = makeCanvas(source.width + pad * 2, source.height + pad * 2)
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(source, pad, pad)
  return canvas
}

/** Pecahkan sudut kod kepada putaran 90 darjah dan baki kecil untuk meluruskannya. */
export function straighten(angle: number): { turns: number; tilt: number } {
  const quarter = Math.round(-angle / 90)
  const rest = Math.round((-angle - quarter * 90) * 2) / 2
  return { turns: ((quarter % 4) + 4) % 4, tilt: Math.abs(rest) < 1.5 ? 0 : rest }
}

/** Putar kotak potong 90 darjah ikut arah jam bersama gambar. */
export const turnRect = (r: Rect): Rect => ({ x: 1 - r.y - r.h, y: r.x, w: r.h, h: r.w })

export const fullRect: Rect = { x: 0, y: 0, w: 1, h: 1 }
