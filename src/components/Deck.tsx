import { Star } from 'lucide-react'
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform, type PanInfo } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { QrCard } from '../lib/types'
import { PaperFace, useFace } from './QrPaper'

const spring = { type: 'spring', stiffness: 330, damping: 30 } as const
/** Jarak mendatar kad di belakang, mengikut kedudukan dalam kipas. */
const spread = [0, 34, 62]
export const paperSize = { width: 'min(78cqw, 70cqh, 22rem)' }

/** Kedudukan kad berbanding kad hadapan dalam dek yang berpusing: ..., -1, 0, 1, ... */
export function offsetOf(index: number, active: number, count: number): number {
  const raw = (((index - active) % count) + count) % count
  return raw > count / 2 ? raw - count : raw
}

/**
 * Dek QR: kad hadapan ialah papan QR yang boleh terus diimbas,
 * kad lain terbuka di belakangnya seperti kipas. Leret untuk bertukar.
 */
export function Deck({ cards, activeId, primaryId, onSelect, onOpen, onStar }: {
  cards: QrCard[]; activeId: string; primaryId: string | null
  onSelect: (id: string) => void; onOpen: (id: string) => void; onStar: (card: QrCard) => void
}) {
  const active = cards.findIndex((c) => c.id === activeId)
  const step = (by: number) => cards.length > 1 && onSelect(cards[(active + by + cards.length) % cards.length].id)
  return (
    <div
      role="group"
      aria-label="Dek QR"
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') step(-1)
        if (e.key === 'ArrowRight') step(1)
      }}
      className="absolute inset-0 [container-type:size]"
    >
      <AnimatePresence initial={false}>
        {cards.map((card, i) => {
          const offset = offsetOf(i, active, cards.length)
          return Math.abs(offset) < spread.length && (
            <Paper key={card.id} card={card} offset={offset} alone={cards.length < 2} primary={card.id === primaryId} onStep={step} onOpen={() => onOpen(card.id)} onSelect={() => onSelect(card.id)} onStar={() => onStar(card)} />
          )
        })}
      </AnimatePresence>
    </div>
  )
}

function Paper({ card, offset, alone, primary, onStep, onOpen, onSelect, onStar }: {
  card: QrCard; offset: number; alone: boolean; primary: boolean
  onStep: (by: number) => void; onOpen: () => void; onSelect: () => void; onStar: () => void
}) {
  const front = offset === 0
  const depth = Math.abs(offset)
  const rest = Math.sign(offset) * spread[depth]
  const reduced = useReducedMotion()
  const face = useFace(card.bank, card.color)
  const x = useMotionValue(rest)
  // Satu nilai mengawal kedudukan dan condong, jadi seretan dan kipas bergerak sebagai satu.
  const rotate = useTransform(x, (v) => 10 * Math.tanh(v / 60))
  const dragged = useRef(false)
  const paper = useRef<HTMLDivElement>(null)
  // Arah kad yang baru dileret keluar (-1 kiri, 1 kanan). Selagi belum jauh, ia kekal di atas.
  const [toss, setToss] = useState(0)

  useEffect(() => {
    if (reduced) {
      x.set(rest)
      return setToss(0)
    }
    if (!toss) {
      const run = animate(x, rest, spring)
      return () => run.stop()
    }
    // Keluar dahulu sehingga hampir tidak bertindih, kemudian baru menyelit ke belakang.
    const out = toss * Math.max((paper.current?.offsetWidth ?? 300) * 0.85, Math.abs(x.get()) + 24)
    const run = animate(x, out, { duration: 0.16, ease: 'easeOut' })
    void run.then(() => setToss(0))
    return () => run.stop()
  }, [rest, reduced, x, toss])

  const onDragEnd = (_: unknown, { offset: o, velocity: v }: PanInfo) => {
    const by = o.x < -60 || v.x < -420 ? 1 : o.x > 60 || v.x > 420 ? -1 : 0
    if (!by || alone) return void animate(x, 0, spring)
    // Mesti diset sebelum kad bertukar, jika tidak ia melompat ke belakang selama satu bingkai.
    flushSync(() => setToss(-by))
    onStep(by)
  }

  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center" style={{ zIndex: toss ? 11 : 10 - depth }}>
      <motion.div
        ref={paper}
        data-card={card.id}
        data-front={front || undefined}
        aria-hidden={!front}
        style={{ ...paperSize, x, rotate, transformOrigin: '50% 105%' }}
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 - depth * 0.045, y: depth * 2 }}
        exit={{ opacity: 0, scale: 0.8 }}
        transition={spring}
        drag={front ? 'x' : false}
        dragMomentum={false}
        onDragStart={() => void (dragged.current = true)}
        onDragEnd={onDragEnd}
        onPointerDown={() => void (dragged.current = false)}
        onClick={front ? undefined : onSelect}
        className="pointer-events-auto relative aspect-[0.74] touch-pan-y rounded-[1.75rem] bg-white shadow-[0_18px_40px_-12px_rgba(20,0,14,0.45),0_2px_6px_rgba(20,0,14,0.18)]"
      >
        <motion.button
          type="button"
          tabIndex={front ? 0 : -1}
          whileTap={front ? { scale: 0.98 } : undefined}
          onClick={() => front && !dragged.current && onOpen()}
          aria-label={`Papar penuh QR ${card.owner}, ${card.bank}`}
          className="flex size-full flex-col rounded-[inherit] p-4 text-left text-[#25131f] select-none"
        >
          <PaperFace card={card} />
        </motion.button>
        {front && (
          <button type="button" aria-pressed={primary} aria-label={primary ? 'Buang daripada QR utama' : 'Jadikan QR utama'} onClick={onStar} className="absolute right-2 top-2.5 grid size-11 place-items-center rounded-full text-[#7b1e4e]">
            <motion.span key={String(primary)} initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }}>
              <Star size={22} fill={primary ? 'currentColor' : 'none'} />
            </motion.span>
          </button>
        )}
        {/* Belakang kad: warna bank. Hilang apabila kad sampai ke hadapan. */}
        <motion.span aria-hidden style={face} initial={false} animate={{ opacity: front || toss ? 0 : 1 }} transition={{ duration: 0.22 }} className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/45" />
      </motion.div>
    </div>
  )
}

/** Dek contoh untuk dompet kosong. Bukan kod QR sebenar, jadi tidak boleh diimbas. */
export function SampleDeck({ children }: { children?: ReactNode }) {
  const finder = 'absolute size-[30%] rounded-[22%] border-[0.55rem] border-[#25131f] after:absolute after:inset-[18%] after:rounded-[20%] after:bg-[#25131f]'
  return (
    <div aria-hidden className="absolute inset-0 [container-type:size]">
      {[['#0F5EC4', -62, -8], ['#FFC83D', 62, 8], ['#0B7F72', -32, -4.5], ['#D63A25', 32, 4.5]].map(([color, x, turn], i) => (
        <div key={String(color)} className="absolute inset-0 grid place-items-center">
          <motion.div
            style={{ ...paperSize, backgroundColor: String(color), transformOrigin: '50% 105%' }}
            initial={{ x: 0, rotate: 0, scale: 0.92 }}
            animate={{ x: Number(x), rotate: Number(turn), scale: i < 2 ? 0.91 : 0.955 }}
            transition={{ ...spring, delay: 0.15 }}
            className="aspect-[0.74] rounded-[1.75rem] ring-1 ring-inset ring-white/45"
          />
        </div>
      ))}
      <div className="absolute inset-0 grid place-items-center">
        <div style={paperSize} className="flex aspect-[0.74] flex-col items-center justify-between rounded-[1.75rem] bg-white p-5 shadow-[0_18px_40px_-12px_rgba(20,0,14,0.45)]">
          <span className="h-3 w-2/5 self-start rounded-full bg-[#25131f]/15" />
          <span className="relative aspect-square w-[74%]">
            <span className={`${finder} left-0 top-0`} />
            <span className={`${finder} right-0 top-0`} />
            <span className={`${finder} bottom-0 left-0`} />
            <span className="absolute bottom-0 right-0 grid size-[56%] place-items-center text-center text-sm font-bold leading-tight text-[#7b1e4e]">{children}</span>
          </span>
          <span className="h-4 w-3/5 rounded-full bg-[#25131f]/15" />
        </div>
      </div>
    </div>
  )
}
