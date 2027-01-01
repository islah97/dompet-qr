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

export function weaveCss(w: Weave): { backgroundImage: string; backgroundSize: string } {
  const images: string[] = []
  for (const dir of ['90deg', '0deg']) {
    for (const t of w.threads) {
      images.push(
        `linear-gradient(${dir}, transparent ${t.at}px, ${t.color} ${t.at}px, ${t.color} ${t.at + t.width}px, transparent ${t.at + t.width}px)`,
      )
    }
  }
  return { backgroundImage: images.join(','), backgroundSize: `${w.size}px ${w.size}px` }
}

export function paintWeave(ctx: CanvasRenderingContext2D, w: Weave, width: number, height: number, scale: number) {
  const step = w.size * scale
  for (const t of w.threads) {
    ctx.fillStyle = t.color
    for (let x = 0; x < width; x += step) ctx.fillRect(x + t.at * scale, 0, t.width * scale, height)
    for (let y = 0; y < height; y += step) ctx.fillRect(0, y + t.at * scale, width, t.width * scale)
  }
}
