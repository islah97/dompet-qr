import { ChevronLeft, ChevronRight, Pencil, Share2, Star, X } from 'lucide-react'
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform, type PanInfo } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Mark, useImageUrl } from '../components/QrPaper'
import { Button, IconButton, toast } from '../components/ui'
import { back, go, replace } from '../lib/router'
import { setActive, togglePrimary, useStore } from '../lib/store'
import { labelText, type QrCard } from '../lib/types'
import { useWakeLock } from '../lib/wakeLock'

let lastShown = ''

const cardNode = (id: string) => document.querySelector(`[data-card="${CSS.escape(id)}"]`)

/** Kedudukan kad dalam timbunan, sebagai clip-path supaya kad kelihatan mengembang tanpa herotan. */
function cardClip(): string {
  const node = cardNode(lastShown)
  if (!node) return 'inset(40% 10% 40% 10% round 24px)'
  let r = node.getBoundingClientRect()
  if (r.top < 0 || r.bottom > innerHeight) {
    node.scrollIntoView({ block: 'center' })
    r = node.getBoundingClientRect()
  }
  const px = (n: number) => `${Math.max(0, Math.round(n))}px`
  return `inset(${px(r.top)} ${px(innerWidth - r.right)} ${px(innerHeight - r.bottom)} ${px(r.left)} round 28px)`
}

const open = 'inset(0px 0px 0px 0px round 0px)'
const spring = { type: 'spring', stiffness: 260, damping: 32 } as const

export function FullView({ card, cards }: { card: QrCard; cards: QrCard[] }) {
  lastShown = card.id
  const { settings } = useStore()
  const awake = useWakeLock()
  const reduced = useReducedMotion()
  const dialog = useRef<HTMLDivElement>(null)
  const [direction, setDirection] = useState(0)
  const y = useMotionValue(0)
  const fade = useTransform(y, [0, 260], [1, 0.55])

  const index = cards.findIndex((c) => c.id === card.id)
  const primary = settings.primaryId === card.id

  const step = (by: number) => {
    const next = cards[index + by]
    if (!next) return
    setDirection(by)
    replace(`qr/${next.id}`)
  }

  // Dek di skrin utama ikut kad yang sedang dipaparkan, supaya penutupan kembali ke kad yang betul.
  useEffect(() => setActive(card.id), [card.id])

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    dialog.current?.focus({ preventScroll: true })
    return () => before?.focus?.({ preventScroll: true })
  }, [])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') back()
    if (e.key === 'ArrowLeft') step(-1)
    if (e.key === 'ArrowRight') step(1)
  }

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const { offset, velocity } = info
    if (Math.abs(offset.x) > Math.abs(offset.y)) {
      if (offset.x < -70 || velocity.x < -450) step(1)
      else if (offset.x > 70 || velocity.x > 450) step(-1)
    } else if (offset.y > 120 || velocity.y > 600) {
      back()
      return
    }
    animate(y, 0, spring)
  }

  const star = async () => {
    try {
      toast((await togglePrimary(card.id)) ? 'Dijadikan QR utama.' : 'Bukan lagi QR utama.')
    } catch {
      toast('Perubahan gagal disimpan. Cuba lagi.')
    }
  }

  const shape = reduced
    ? { initial: { opacity: 0 }, shown: { opacity: 1 }, gone: { opacity: 0 } }
    : { initial: () => ({ clipPath: cardClip() }), shown: { clipPath: open }, gone: () => ({ clipPath: cardClip() }) }

  return (
    <motion.div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-label={`QR ${card.owner}, ${card.bank}`}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      variants={shape}
      initial="initial"
      animate="shown"
      exit="gone"
      transition={reduced ? { duration: 0.15 } : spring}
      // Sentiasa putih, juga dalam mod gelap, supaya kamera mudah mengimbas.
      className="fixed inset-0 z-20 overflow-hidden bg-white text-[#25131f] outline-none [--accent:#7b1e4e] [--ink:#25131f] [--line:#d9cfd8] [--muted:#6e5a68] [--on-accent:#fff] [--surface:#fff]"
    >
      <motion.div style={{ y, opacity: fade }} className="mx-auto flex h-full max-w-lg flex-col">
        <header className="pt-safe px-safe flex items-center justify-between">
          <IconButton label="Tutup" onClick={back} className="-ml-2"><X /></IconButton>
          <IconButton label={primary ? 'Buang daripada QR utama' : 'Jadikan QR utama'} aria-pressed={primary} onClick={() => void star()} className="-mr-2 text-accent">
            <motion.span key={String(primary)} initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }}>
              <Star fill={primary ? 'currentColor' : 'none'} />
            </motion.span>
          </IconButton>
        </header>

        <div className="relative min-h-0 grow">
          <AnimatePresence initial={false} custom={direction} mode="popLayout">
            <motion.div
              key={card.id}
              custom={direction}
              variants={{
                from: (d: number) => ({ x: `${d * 100}%`, opacity: 0 }),
                at: { x: 0, opacity: 1 },
                to: (d: number) => ({ x: `${d * -100}%`, opacity: 0 }),
              }}
              initial="from"
              animate="at"
              exit="to"
              transition={{ type: 'spring', stiffness: 340, damping: 36 }}
              drag
              dragDirectionLock
              dragSnapToOrigin
              dragElastic={{ left: index < cards.length - 1 ? 0.7 : 0.15, right: index > 0 ? 0.7 : 0.15, top: 0.05, bottom: 0.6 }}
              dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
              onDragEnd={onDragEnd}
              className="absolute inset-0 flex touch-none flex-col items-center justify-center gap-5 px-5"
            >
              <Slide card={card} />
            </motion.div>
          </AnimatePresence>
        </div>

        {cards.length > 1 && (
          <nav aria-label="Tukar QR" className="flex items-center justify-center gap-2 text-sm text-muted">
            <IconButton label="QR sebelumnya" disabled={index <= 0} onClick={() => step(-1)}><ChevronLeft /></IconButton>
            <span className="min-w-20 text-center tabular-nums">{index + 1} daripada {cards.length}</span>
            <IconButton label="QR seterusnya" disabled={index >= cards.length - 1} onClick={() => step(1)}><ChevronRight /></IconButton>
          </nav>
        )}

        <footer className="pb-safe px-safe grid grid-cols-[1fr_auto] gap-3 pt-2">
          <Button tone="accent" onClick={() => go(`qr/${card.id}/kongsi`)} className="text-lg"><Share2 size={20} /> Kongsi</Button>
          <Button onClick={() => go(`qr/${card.id}/edit`)}><Pencil size={18} /> Edit</Button>
          {awake && <p className="col-span-2 text-center text-sm text-muted">Skrin kekal hidup semasa QR dipaparkan</p>}
        </footer>
      </motion.div>
    </motion.div>
  )
}

function Slide({ card }: { card: QrCard }) {
  const url = useImageUrl(card)
  return (
    <>
      <div className="flex max-w-full shrink-0 items-center gap-3">
        <Mark bank={card.bank} color={card.color} className="size-12 text-sm" />
        <div className="min-w-0">
          {card.framed ? (
            <>
              <p className={`line-clamp-4 font-extrabold leading-tight wrap-break-word ${card.owner.length > 32 ? 'text-base' : 'text-xl'}`}>{card.owner}</p>
              <p className="truncate text-sm text-muted">{card.bank}, {labelText[card.label]}</p>
            </>
          ) : (
            <>
              <p className="truncate text-lg font-bold leading-tight">{card.bank}</p>
              <p className="text-sm text-muted">{labelText[card.label]}</p>
            </>
          )}
        </div>
      </div>
      {url && (
        <img src={url} alt={`Kod QR ${card.bank} untuk ${card.owner}`} draggable={false} className={`min-h-0 w-full shrink object-contain select-none ${card.framed ? '' : 'max-w-[min(100%,54dvh)]'}`} />
      )}
      {!card.framed && <p className={`line-clamp-3 max-w-full shrink-0 text-center font-extrabold leading-[1.12] text-balance wrap-break-word ${card.owner.length > 36 ? 'text-[clamp(1.15rem,5.6vw,1.75rem)]' : 'text-[clamp(1.5rem,7.5vw,2.25rem)]'}`}>{card.owner}</p>}
      {!card.readable && (
        <p className="shrink-0 text-center text-sm font-medium text-[#7f4600]">Kod ini tidak dapat dibaca semasa disimpan. Uji imbas, atau ganti gambar melalui Edit.</p>
      )}
    </>
  )
}
