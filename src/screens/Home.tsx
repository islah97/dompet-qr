import { ArrowUpDown, Maximize2, Pencil, Plus, Search, Settings as Gear, Share2, Star } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Deck, SampleDeck } from '../components/Deck'
import { Button, IconButton, inputClass, Sheet, toast } from '../components/ui'
import { Thumb, useArtUrl, useFace } from '../components/WalletCard'
import { backupDue, snoozeUntil } from '../lib/backup'
import { initialsOf } from '../lib/banks'
import { isStandalone } from '../lib/platform'
import { go } from '../lib/router'
import { displayOrder, setActive, togglePrimary, updateSettings, useStore } from '../lib/store'
import { labelText, type Label, type QrCard } from '../lib/types'
import { textOn } from '../lib/weave'

type Filter = 'semua' | Label
const filters: { value: Filter; text: string }[] = [
  { value: 'semua', text: 'Semua' },
  { value: 'peribadi', text: 'Peribadi' },
  { value: 'bisnes', text: 'Bisnes' },
]

const brand = '#7B1E4E'

/** Latar berwarna di belakang dek. Bertukar mengikut bank kad hadapan. */
function Stage({ bank, color }: { bank: string; color: string }) {
  const face = useFace(bank, color)
  return (
    <AnimatePresence initial={false}>
      <motion.div
        key={bank + color}
        aria-hidden
        style={face}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, transition: { delay: 0.3, duration: 0.01 } }}
        transition={{ duration: 0.3 }}
        className="absolute inset-x-0 bottom-[22%] top-0 rounded-b-[2.25rem]"
      />
    </AnimatePresence>
  )
}

export function Home() {
  const { cards, settings, activeId } = useStore()
  const [filter, setFilter] = useState<Filter>('semua')
  const [listing, setListing] = useState(false)

  const ordered = useMemo(() => displayOrder(cards, settings.primaryId), [cards, settings.primaryId])
  const shown = ordered.filter((c) => filter === 'semua' || c.label === filter)
  const active = shown.find((c) => c.id === activeId) ?? shown[0]
  const color = active?.color ?? brand
  const text = textOn(color)

  if (cards.length === 0) return <Empty />

  const pick = (next: Filter) => {
    setFilter(next)
    // Kad hadapan mesti ada dalam tapisan, supaya dek dan warna bar status sentiasa sepadan.
    const inside = ordered.filter((c) => next === 'semua' || c.label === next)
    if (inside.length && !inside.some((c) => c.id === active?.id)) setActive(inside[0].id)
  }

  const star = async (card: QrCard) => {
    try {
      toast((await togglePrimary(card.id)) ? 'Dijadikan QR utama.' : 'Bukan lagi QR utama.')
    } catch {
      toast('Perubahan gagal disimpan. Cuba lagi.')
    }
  }

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <section className="relative flex min-h-[19rem] flex-1 flex-col">
        <Stage bank={active?.bank ?? ''} color={color} />
        <div style={{ color: text }} className="relative mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col transition-colors duration-300">
          <header data-stage className="pt-safe px-safe flex items-center">
            <h1 className="wide grow text-[1.45rem] font-extrabold tracking-tight">DompetQR</h1>
            {cards.length > 1 && <IconButton label="Semua QR" onClick={() => setListing(true)}><Search size={22} /></IconButton>}
            <IconButton label="Tetapan" onClick={() => go('tetapan')} className="-mr-2"><Gear size={22} /></IconButton>
          </header>
          {cards.length > 1 && (
            <div data-stage role="group" aria-label="Tapis ikut label" className="px-safe flex gap-1 pb-2">
              {filters.map((f) => {
                const on = filter === f.value
                const count = f.value === 'semua' ? cards.length : cards.filter((c) => c.label === f.value).length
                return (
                  <motion.button
                    key={f.value}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    aria-pressed={on}
                    aria-label={`${f.text}, ${count} QR`}
                    onClick={() => pick(f.value)}
                    style={on ? { backgroundColor: text, color } : undefined}
                    className="min-h-11 whitespace-nowrap rounded-full px-3.5 text-[0.95rem] font-semibold max-[350px]:px-2.5"
                  >
                    {f.text} <span className="tabular-nums">{count}</span>
                  </motion.button>
                )
              })}
            </div>
          )}
          <div className="relative min-h-0 flex-1">
            {active ? (
              <Deck cards={shown} activeId={active.id} primaryId={settings.primaryId} onSelect={setActive} onOpen={(id) => go(`qr/${id}`)} onStar={(c) => void star(c)} />
            ) : (
              <div className="grid h-full place-content-center justify-items-center gap-3 pb-[18%] text-center">
                <p className="text-lg font-bold">Tiada QR {filter !== 'semua' && labelText[filter]} lagi.</p>
                <Button onClick={() => setFilter('semua')}>Papar semua QR</Button>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="pb-safe mx-auto grid w-full max-w-lg grid-cols-1 gap-3 pt-3">
        {backupDue(settings, cards.length) && (
          <section aria-label="Peringatan backup" className="px-safe">
            <div className="flex items-center gap-1 rounded-2xl bg-warn-soft py-1 pl-4 pr-2 text-[0.95rem] text-warn">
              <p className="grow font-semibold leading-tight">{settings.lastBackupAt ? 'Masa untuk backup semula' : 'QR anda belum ada backup'}</p>
              <button type="button" className="min-h-11 px-2 font-bold underline underline-offset-4" onClick={() => go('tetapan')}>Backup</button>
              <button type="button" className="min-h-11 px-2 font-semibold" onClick={() => void updateSettings({ snoozedUntil: snoozeUntil() })}>Nanti</button>
            </div>
          </section>
        )}
        <Rail cards={shown} activeId={active?.id} onSelect={setActive} />
        {active && (
          <div className="px-safe grid grid-cols-[1fr_auto_auto] gap-2.5 *:whitespace-nowrap max-[350px]:gap-2 max-[350px]:*:text-[0.9rem]">
            <Button onClick={() => go(`qr/${active.id}`)} className="border-ink! bg-ink! text-canvas! max-[350px]:[&>svg]:hidden"><Maximize2 size={19} /> Papar penuh</Button>
            <Button onClick={() => go(`kongsi/${active.id}`)}><Share2 size={19} /> Kongsi</Button>
            <Button onClick={() => go(`edit/${active.id}`)} aria-label="Edit" title="Edit"><Pencil size={19} /></Button>
          </div>
        )}
      </div>

      <Sheet open={listing} title="Semua QR" onClose={() => setListing(false)} tall>
        <All
          cards={ordered}
          primaryId={settings.primaryId}
          onPick={(card) => {
            if (filter !== 'semua' && card.label !== filter) setFilter('semua')
            setActive(card.id)
            setListing(false)
          }}
          onReorder={() => {
            setListing(false)
            go('susun')
          }}
        />
      </Sheet>
    </div>
  )
}

/** Rel kad mini: pilih bank dengan satu sentuhan. Guna gambar kad jika ada. */
function Rail({ cards, activeId, onSelect }: { cards: QrCard[]; activeId?: string; onSelect: (id: string) => void }) {
  const rail = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = rail.current
    const item = box?.querySelector<HTMLElement>('[aria-pressed=true]')
    if (box && item) box.scrollTo({ left: item.offsetLeft - (box.clientWidth - item.clientWidth) / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [activeId, cards.length])
  return (
    <div ref={rail} role="group" aria-label="Pilih QR" className="px-safe relative flex gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain pb-1 pt-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {cards.map((c) => (
        // Dua kad dari bank yang sama dibezakan dengan nama pemilik.
        <Mini key={c.id} card={c} text={cards.some((o) => o.id !== c.id && o.bank === c.bank) ? c.owner : c.bank} on={c.id === activeId} onSelect={() => onSelect(c.id)} />
      ))}
      <RailItem label="Tambah QR" text="Tambah" onClick={() => go('tambah')}>
        <span className="grid size-full place-items-center rounded-[inherit] border-2 border-dashed border-muted/60 text-ink"><Plus size={22} /></span>
      </RailItem>
    </div>
  )
}

function RailItem({ label, text, on, onClick, children }: { label: string; text: string; on?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <motion.button type="button" aria-label={label} aria-pressed={on} whileTap={{ scale: 0.93 }} onClick={onClick} className="w-[4.75rem] shrink-0">
      <motion.span
        animate={{ y: on ? -5 : 0 }}
        transition={{ type: 'spring', stiffness: 480, damping: 24 }}
        className={`block aspect-[1.586] overflow-hidden rounded-[10px] ${on ? 'shadow-[0_0_0_2px_var(--canvas),0_0_0_4.5px_var(--ink)]' : ''}`}
      >
        {children}
      </motion.span>
      <span className={`mt-1 block truncate text-xs ${on ? 'font-bold' : 'font-medium text-muted'}`}>{text}</span>
    </motion.button>
  )
}

function Mini({ card, text, on, onSelect }: { card: QrCard; text: string; on: boolean; onSelect: () => void }) {
  const face = useFace(card.bank, card.color)
  const art = useArtUrl(card)
  return (
    <RailItem label={`${card.bank}, ${card.owner}`} text={text} on={on} onClick={onSelect}>
      {card.art ? (
        <span style={{ backgroundColor: card.color }} className="block size-full">{art && <img src={art} alt="" draggable={false} className="size-full object-cover" />}</span>
      ) : (
        <span style={face} className="wide grid size-full place-items-center text-lg font-extrabold">{initialsOf(card.bank)}</span>
      )}
    </RailItem>
  )
}

/** Senarai penuh dengan carian. */
function All({ cards, primaryId, onPick, onReorder }: { cards: QrCard[]; primaryId: string | null; onPick: (c: QrCard) => void; onReorder: () => void }) {
  const [query, setQuery] = useState('')
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const found = cards.filter((c) => words.every((w) => `${c.bank} ${c.owner} ${c.label}`.toLowerCase().includes(w)))
  return (
    <>
      <div className="relative shrink-0 p-0.5">
        <Search size={20} aria-hidden className="absolute left-4 top-4 text-muted" />
        <input type="search" enterKeyHint="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari nama atau bank" aria-label="Cari nama atau bank" className={`${inputClass} pl-11`} />
      </div>
      <ul className="mt-2 min-h-0 grow overflow-y-auto overflow-x-hidden overscroll-contain">
        {found.map((c) => (
          <li key={c.id}>
            <button type="button" onClick={() => onPick(c)} className="flex min-h-16 w-full items-center gap-3 rounded-xl px-1 text-left active:bg-surface">
              <span className="grid w-16 shrink-0 place-items-center"><Thumb card={c} className="h-10 w-14 text-sm" /></span>
              <span className="min-w-0 grow">
                <span className="block truncate font-bold">{c.owner}</span>
                <span className="block truncate text-sm text-muted">{c.bank}, {labelText[c.label]}</span>
              </span>
              {c.id === primaryId && <Star size={18} fill="currentColor" aria-label="QR utama" className="shrink-0 text-accent" />}
            </button>
          </li>
        ))}
        {found.length === 0 && <li className="py-10 text-center font-semibold">Tiada QR yang sepadan.</li>}
      </ul>
      <Button onClick={onReorder} className="mt-2 shrink-0"><ArrowUpDown size={18} /> Susun semula</Button>
    </>
  )
}

function Empty() {
  const installed = isStandalone()
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <section className="relative flex min-h-[19rem] flex-1 flex-col">
        <Stage bank="DompetQR" color={brand} />
        <div className="relative mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col text-white">
          <header data-stage className="pt-safe px-safe flex items-center">
            <h1 className="wide grow text-[1.45rem] font-extrabold tracking-tight">DompetQR</h1>
            <IconButton label="Tetapan" onClick={() => go('tetapan')} className="-mr-2"><Gear size={22} /></IconButton>
          </header>
          <div className="relative min-h-0 flex-1"><SampleDeck>QR anda di sini</SampleDeck></div>
        </div>
      </section>
      <main className="pb-safe px-safe mx-auto w-full max-w-lg pt-4">
        <h2 className="text-[1.6rem] font-extrabold leading-tight">Semua QR bayaran anda, sedia diimbas</h2>
        {installed ? (
          <>
            <p className="mt-2 text-muted">Simpan kod QR bank dan e-wallet, tunjuk kepada pembayar, atau kongsi ke WhatsApp. Semuanya kekal dalam telefon ini.</p>
            <Button tone="accent" onClick={() => go('tambah')} className="mt-5 w-full text-lg"><Plus size={22} /> Tambah QR</Button>
          </>
        ) : (
          <>
            <p className="mt-3 rounded-2xl bg-warn-soft px-4 py-3 text-[0.95rem] leading-snug text-warn">
              <strong>Pasang app dahulu, baru tambah QR.</strong> Simpanan dalam pelayar dan dalam app boleh berasingan, terutama pada iPhone.
            </p>
            <Button tone="accent" onClick={() => go('pasang')} className="mt-4 w-full text-lg">Lihat cara pasang</Button>
            <Button onClick={() => go('tambah')} className="mt-2.5 w-full">Tambah QR tanpa pasang</Button>
          </>
        )}
        <Button tone="ghost" onClick={() => go('tetapan')} className="w-full">Pulihkan dari backup</Button>
      </main>
    </div>
  )
}
