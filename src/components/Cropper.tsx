import { Frame, Maximize, RotateCw, ScanLine } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { crop, detect, findPoster, fullRect, rotate, straighten, toPicture, turnRect, type Detection, type Picture, type Rect } from '../lib/image'
import { Button, Notice } from './ui'

const min = 0.08
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

type Handle = 'move' | 'nw' | 'ne' | 'sw' | 'se'
const corners = [
  { id: 'nw', text: 'kiri atas', at: 'left-0 top-0 -translate-x-1/2 -translate-y-1/2', mark: 'left-1/2 top-1/2 border-l-4 border-t-4' },
  { id: 'ne', text: 'kanan atas', at: 'right-0 top-0 translate-x-1/2 -translate-y-1/2', mark: 'right-1/2 top-1/2 border-r-4 border-t-4' },
  { id: 'sw', text: 'kiri bawah', at: 'left-0 bottom-0 -translate-x-1/2 translate-y-1/2', mark: 'left-1/2 bottom-1/2 border-l-4 border-b-4' },
  { id: 'se', text: 'kanan bawah', at: 'right-0 bottom-0 translate-x-1/2 translate-y-1/2', mark: 'right-1/2 bottom-1/2 border-r-4 border-b-4' },
] as const

export function adjust(r: Rect, handle: Handle, dx: number, dy: number): Rect {
  if (handle === 'move') return { ...r, x: clamp(r.x + dx, 0, 1 - r.w), y: clamp(r.y + dy, 0, 1 - r.h) }
  let { x, y } = r
  let right = r.x + r.w
  let bottom = r.y + r.h
  if (handle[1] === 'w') x = clamp(x + dx, 0, right - min)
  else right = clamp(right + dx, x + min, 1)
  if (handle[0] === 'n') y = clamp(y + dy, 0, bottom - min)
  else bottom = clamp(bottom + dy, y + min, 1)
  return { x, y, w: right - x, h: bottom - y }
}

export function Cropper({ source, onDone, onCancel }: { source: HTMLCanvasElement; onDone: (r: Picture) => void; onCancel: () => void }) {
  const [turns, setTurns] = useState(0)
  const [tilt, setTilt] = useState(0)
  const [rect, setRect] = useState<Rect>(fullRect)
  const [status, setStatus] = useState<'checking' | 'ok' | 'bad'>('checking')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const drag = useRef<{ handle: Handle; x: number; y: number; rect: Rect } | null>(null)

  const turned = useMemo(() => rotate(source, turns * 90), [source, turns])
  const canvas = useMemo(() => rotate(turned, tilt), [turned, tilt])
  const ratio = canvas.width / canvas.height

  const view = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const out = view.current
    if (!out) return
    const scale = Math.min(1, 1100 / Math.max(canvas.width, canvas.height))
    out.width = canvas.width * scale
    out.height = canvas.height * scale
    out.getContext('2d')?.drawImage(canvas, 0, 0, out.width, out.height)
  }, [canvas])

  /** Luruskan gambar ikut kod QR, kemudian potong ke poster penuh atau ke kod itu sahaja. */
  const fit = async (to: 'poster' | 'kod', live: () => boolean) => {
    const area = (image: HTMLCanvasElement, d: Detection) => (to === 'kod' ? d.box : findPoster(image, d.code))
    const found = await detect(source)
    if (!live()) return
    if (!found) return setRect(fullRect)
    const fix = straighten(found.angle)
    const upright = rotate(rotate(source, fix.turns * 90), fix.tilt)
    const straight = upright === source ? found : await detect(upright)
    if (!live()) return
    if (straight) {
      setTurns(fix.turns)
      setTilt(fix.tilt)
      setRect(area(upright, straight))
    } else {
      setTurns(0)
      setTilt(0)
      setRect(area(source, found))
    }
  }

  useEffect(() => {
    let live = true
    void fit('poster', () => live)
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source])

  // Semak kawasan yang dipilih setiap kali ia berubah.
  useEffect(() => {
    let live = true
    setStatus('checking')
    const t = setTimeout(async () => {
      const found = await detect(crop(canvas, rect)).catch(() => null)
      if (live) setStatus(found ? 'ok' : 'bad')
    }, 220)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [canvas, rect])

  const start = (handle: Handle) => (e: React.PointerEvent) => {
    e.preventDefault()
    e.stopPropagation()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    drag.current = { handle, x: e.clientX, y: e.clientY, rect }
  }
  const move = (e: React.PointerEvent) => {
    const d = drag.current
    const size = box.current?.getBoundingClientRect()
    if (!d || !size) return
    setRect(adjust(d.rect, d.handle, (e.clientX - d.x) / size.width, (e.clientY - d.y) / size.height))
  }
  const stop = () => {
    drag.current = null
  }
  const keys = (handle: Handle) => (e: React.KeyboardEvent) => {
    const by = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] }[e.key]
    if (!by) return
    e.preventDefault()
    setRect((r) => adjust(r, handle, by[0], by[1]))
  }
  const pointer = (handle: Handle) => ({
    onPointerDown: start(handle), onPointerMove: move, onPointerUp: stop, onPointerCancel: stop, onKeyDown: keys(handle),
  })

  const finish = async () => {
    setBusy(true)
    setFailed(false)
    try {
      onDone(await toPicture(crop(canvas, rect)))
    } catch {
      setFailed(true)
      setBusy(false)
    }
  }

  const pct = (v: number) => `${v * 100}%`
  return (
    <div className="grid gap-4">
      <div className="flex justify-center rounded-3xl bg-[#150d13] p-6">
        <div ref={box} className="relative touch-none select-none" style={{ aspectRatio: ratio, width: `min(100%, calc(46dvh * ${ratio}))` }}>
          <canvas ref={view} className="size-full" />
          <div className="absolute inset-0 overflow-hidden">
            <div className="absolute shadow-[0_0_0_2000px_rgba(21,13,19,0.66)]" style={{ left: pct(rect.x), top: pct(rect.y), width: pct(rect.w), height: pct(rect.h) }} />
          </div>
          <div className="absolute" style={{ left: pct(rect.x), top: pct(rect.y), width: pct(rect.w), height: pct(rect.h) }}>
            <div role="button" tabIndex={0} aria-label="Alih kawasan potong. Guna kekunci anak panah." {...pointer('move')} className="absolute inset-0 cursor-move touch-none border-2 border-white/90" />
            {corners.map((c) => (
              <div key={c.id} role="button" tabIndex={0} aria-label={`Laras penjuru ${c.text}. Guna kekunci anak panah.`} {...pointer(c.id)} className={`absolute size-12 cursor-pointer touch-none ${c.at}`}>
                <span className={`absolute size-5 border-white ${c.mark}`} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div role="status">
        {status === 'bad' ? (
          <Notice>
            <strong>Kod QR tidak dapat dibaca.</strong> Cuba potong rapat pada kod, luruskan gambar, atau guna gambar yang lebih jelas.
          </Notice>
        ) : (
          <Notice tone="ok">{status === 'ok' ? <strong>Kod QR boleh dibaca.</strong> : 'Menyemak kod QR…'}</Notice>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Button onClick={() => { setTurns((t) => (t + 1) % 4); setRect(turnRect) }}><RotateCw size={18} /> Putar 90°</Button>
        <Button onClick={() => void fit('kod', () => true)}><ScanLine size={18} /> Kod sahaja</Button>
        <Button onClick={() => void fit('poster', () => true)}><Frame size={18} /> Poster QR</Button>
        <Button onClick={() => setRect(fullRect)}><Maximize size={18} /> Penuh</Button>
      </div>
      <label className="grid grid-cols-[auto_1fr_3rem] items-center gap-3 font-semibold">
        Luruskan
        <input type="range" min={-45} max={45} step={0.5} value={tilt} onChange={(e) => setTilt(Number(e.target.value))} className="h-11 w-full accent-(--accent)" />
        <span className="text-right text-sm font-medium tabular-nums text-muted">{tilt}°</span>
      </label>

      {failed && <p role="alert" className="text-danger">Gambar gagal diproses. Cuba gambar lain.</p>}
      <div className="grid grid-cols-[auto_1fr] gap-3">
        <Button onClick={onCancel}>Batal</Button>
        <Button tone="accent" disabled={busy} onClick={() => void finish()}>{status === 'bad' ? 'Guna juga gambar ini' : 'Guna gambar ini'}</Button>
      </div>
    </div>
  )
}
