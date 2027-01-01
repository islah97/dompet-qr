import { hash } from './banks'

/**
 * Corak petak kain pelikat untuk muka kad. Dijana daripada nama bank,
 * jadi setiap bank ada tenunan sendiri tanpa perlu guna logo.
 */
export interface Thread {
  at: number
  width: number
  color: string
}

export interface Weave {
  size: number
  threads: Thread[]
}

export function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}

const ink = '#25131f'

/** Warna teks yang paling jelas di atas warna kad. */
export function textOn(hex: string): string {
  const l = luminance(hex)
  const white = 1.05 / (l + 0.05)
  const dark = (l + 0.05) / (luminance(ink) + 0.05)
  return white >= 4 || white >= dark ? '#ffffff' : ink
}

export function weaveFor(name: string, color: string): Weave {
  let seed = hash(name.trim().toLowerCase()) || 1
  const next = (n: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return (seed >>> 8) % n
  }
  const onDark = textOn(color) === '#ffffff'
  const pale = (a: number) => `rgba(255,255,255,${a})`
  const deep = (a: number) => `rgba(20,0,14,${a})`

  const size = 72 + next(5) * 8
  const band = 18 + next(12)
  const bandAt = 6 + next(8)
  const threads: Thread[] = [
    { at: bandAt, width: band, color: deep(onDark ? 0.13 : 0.07) },
    { at: bandAt + Math.floor(band / 2) - 1, width: 2, color: pale(onDark ? 0.2 : 0.5) },
  ]
  const fine = 1 + next(3)
  const from = bandAt + band + 7
  for (let i = 0; i < fine; i++) {
    threads.push({ at: from + i * 6, width: 1 + next(2), color: pale(onDark ? 0.17 : 0.42) })
  }
  return { size, threads }
}

const tiles = new Map<string, { backgroundImage: string; backgroundSize: string }>()

/**
 * Corak sebagai satu jubin gambar yang dilukis sekali. Gradient CSS berlapis dilukis semula
 * pada setiap bingkai animasi dan membuat leretan tersangkut.
 */
export function weaveTile(name: string, color: string) {
  const key = `${name}|${color}`
  let tile = tiles.get(key)
  if (!tile) {
    const w = weaveFor(name, color)
    const scale = Math.min(3, Math.ceil(window.devicePixelRatio || 1))
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = w.size * scale
    const ctx = canvas.getContext('2d')
    if (ctx) paintWeave(ctx, w, canvas.width, canvas.height, scale)
    tile = { backgroundImage: `url(${canvas.toDataURL()})`, backgroundSize: `${w.size}px ${w.size}px` }
    tiles.set(key, tile)
  }
  return tile
}

export function paintWeave(ctx: CanvasRenderingContext2D, w: Weave, width: number, height: number, scale: number) {
  const step = w.size * scale
  for (const t of w.threads) {
    ctx.fillStyle = t.color
    for (let x = 0; x < width; x += step) ctx.fillRect(x + t.at * scale, 0, t.width * scale, height)
    for (let y = 0; y < height; y += step) ctx.fillRect(0, y + t.at * scale, width, t.width * scale)
  }
}
