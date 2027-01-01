import { RotateCw, ScanLine } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { cardRatio, detectCard, frameRect, maxZoom, renderArt, sharpWidth, type Frame } from '../lib/art'
import { rotate } from '../lib/image'
import { Button, Notice } from './ui'

export interface Art {
  art: ArrayBuffer
  artType: string
}

/** Gerakkan dan zum gambar di dalam bingkai berbentuk kad. */
export function ArtCropper({ source, onDone, onCancel }: { source: HTMLCanvasElement; onDone: (art: Art, color: string) => void; onCancel: () => void }) {
  const [turns, setTurns] = useState(0)
  const canvas = useMemo(() => rotate(source, turns * 90), [source, turns])
  const [frame, setFrame] = useState<Frame>({ zoom: 1, cx: 0, cy: 0 })
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const view = useRef<HTMLCanvasElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())

  /** Muatkan bingkai pada kad yang dikesan; jika tiada, letak di tengah. */
  const fit = useCallback(() => {
    const found = detectCard(canvas)
    const cover = Math.min(canvas.width, canvas.height * cardRatio)
    setFrame(
      found
        ? {
            // Sedikit ke dalam supaya jidar latar tidak ikut sama.
            zoom: Math.min(maxZoom, cover / (found.w * canvas.width * 0.99)),
            cx: (found.x + found.w / 2) * canvas.width,
            cy: (found.y + found.h / 2) * canvas.height,
          }
        : { zoom: 1, cx: canvas.width / 2, cy: canvas.height / 2 },
    )
  }, [canvas])

  useEffect(() => {
    const out = view.current
    if (!out) return
    out.width = canvas.width
    out.height = canvas.height
    out.getContext('2d')?.drawImage(canvas, 0, 0)
    fit()
  }, [canvas, fit])

  const r = frameRect(frame, canvas.width, canvas.height)

  /** Gerakan dalam piksel skrin, zum sebagai gandaan. */
  const adjust = (dx: number, dy: number, factor = 1) => {
    const size = box.current?.getBoundingClientRect()
    if (!size) return
    setFrame((f) => {
      const now = frameRect(f, canvas.width, canvas.height)
      const scale = now.w / size.width
      const next = frameRect({ zoom: now.zoom * factor, cx: now.x + now.w / 2 - dx * scale, cy: now.y + now.h / 2 - dy * scale }, canvas.width, canvas.height)
      return { zoom: next.zoom, cx: next.x + next.w / 2, cy: next.y + next.h / 2 }
    })
  }

  const down = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
  }
  const move = (e: React.PointerEvent) => {
    const map = pointers.current
    const last = map.get(e.pointerId)
    if (!last) return
    const point = { x: e.clientX, y: e.clientY }
    const other = [...map].find(([id]) => id !== e.pointerId)?.[1]
    map.set(e.pointerId, point)
    if (!other) return adjust(point.x - last.x, point.y - last.y)
    // Cubit dengan dua jari untuk zum.
    const before = Math.hypot(last.x - other.x, last.y - other.y)
    const after = Math.hypot(point.x - other.x, point.y - other.y)
    adjust((point.x - last.x) / 2, (point.y - last.y) / 2, before ? after / before : 1)
  }
  const up = (e: React.PointerEvent) => pointers.current.delete(e.pointerId)

  const onKeyDown = (e: React.KeyboardEvent) => {
    const by = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key]
    if (!by) return
    e.preventDefault()
    adjust(by[0], by[1])
  }

  const finish = async () => {
    setBusy(true)
    setFailed(false)
    try {
      const { blob, color } = await renderArt(canvas, frame)
      onDone({ art: await blob.arrayBuffer(), artType: blob.type }, color)
    } catch {
      setFailed(true)
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-4">
      <p className="text-muted">Gerakkan dan zum sehingga kad memenuhi bingkai.</p>
      <div className="rounded-3xl bg-[#150d13] p-4">
        <div
          ref={box}
          role="application"
          tabIndex={0}
          aria-label="Kedudukan gambar kad. Guna kekunci anak panah untuk gerakkan."
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onKeyDown={onKeyDown}
          onWheel={(e) => adjust(0, 0, e.deltaY < 0 ? 1.06 : 1 / 1.06)}
          className="relative aspect-[1.586] w-full cursor-move touch-none select-none overflow-hidden rounded-[4.5%/7.1%] ring-2 ring-white/80"
        >
          <canvas
            ref={view}
            className="absolute max-w-none"
            style={{ width: `${(canvas.width / r.w) * 100}%`, height: `${(canvas.height / r.h) * 100}%`, left: `${(-r.x / r.w) * 100}%`, top: `${(-r.y / r.h) * 100}%` }}
          />
        </div>
      </div>

      <label className="grid grid-cols-[auto_1fr] items-center gap-3 font-semibold">
        Zum
        <input
          type="range"
          min={0}
          max={Math.log(maxZoom)}
          step={0.01}
          value={Math.log(r.zoom)}
          onChange={(e) => setFrame({ zoom: Math.exp(Number(e.target.value)), cx: r.x + r.w / 2, cy: r.y + r.h / 2 })}
          className="h-11 w-full accent-(--accent)"
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <Button onClick={() => setTurns((t) => (t + 1) % 4)}><RotateCw size={18} /> Putar 90°</Button>
        <Button onClick={fit}><ScanLine size={18} /> Cari kad</Button>
      </div>

      {r.w < sharpWidth && <Notice>Bahagian yang dipilih kecil, jadi kad mungkin nampak kabur. Guna screenshot yang lebih besar atau zum kad sebelum screenshot.</Notice>}
      <p className="text-sm text-muted">Pastikan tiada nombor kad, tarikh luput atau CVV dalam bingkai.</p>
      {failed && <p role="alert" className="text-danger">Gambar gagal diproses. Cuba gambar lain.</p>}
      <div className="grid grid-cols-[auto_1fr] gap-3">
        <Button onClick={onCancel}>Batal</Button>
        <Button tone="accent" disabled={busy} onClick={() => void finish()}>Guna gambar kad</Button>
      </div>
    </div>
  )
}
