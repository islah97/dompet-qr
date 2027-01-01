import { ArrowUpDown, Plus, Search, Settings as Gear, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CardFace } from '../components/WalletCard'
import { Button, IconButton, inputClass } from '../components/ui'
import { backupDue, snoozeUntil } from '../lib/backup'
import { isStandalone } from '../lib/platform'
import { go } from '../lib/router'
import { displayOrder, updateSettings, useStore } from '../lib/store'
import type { Label } from '../lib/types'

const filters: { value: 'semua' | Label; text: string }[] = [
  { value: 'semua', text: 'Semua' },
  { value: 'peribadi', text: 'Peribadi' },
  { value: 'bisnes', text: 'Bisnes' },
]

export function Home() {
  const { cards, settings } = useStore()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'semua' | Label>('semua')
  const first = useRef(true)
  useEffect(() => {
    first.current = false
  }, [])

  const shown = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
    return displayOrder(cards, settings.primaryId).filter((c) => {
      const text = `${c.bank} ${c.owner} ${c.label}`.toLowerCase()
      return (filter === 'semua' || c.label === filter) && words.every((w) => text.includes(w))
    })
  }, [cards, settings.primaryId, query, filter])

  const due = backupDue(settings, cards.length)
  const reset = () => {
    setQuery('')
    setFilter('semua')
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
      <header className="pt-safe px-safe flex items-center pb-3">
        <h1 className="wide grow text-[1.7rem] font-extrabold tracking-tight">DompetQR</h1>
        {cards.length > 1 && (
          <IconButton label="Susun semula" onClick={() => go('susun')}><ArrowUpDown size={22} /></IconButton>
        )}
        <IconButton label="Tetapan" onClick={() => go('tetapan')} className="-mr-2"><Gear size={22} /></IconButton>
      </header>

      <main className="px-safe grow pb-36">
        {cards.length === 0 ? (
          <Empty />
        ) : (
          <>
            {cards.length > 1 && (
              <div className="mb-5 grid gap-3">
                <div className="relative">
                  <Search size={20} aria-hidden className="absolute left-3.5 top-3.5 text-muted" />
                  <input
                    type="search"
                    enterKeyHint="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Cari nama atau bank"
                    aria-label="Cari nama atau bank"
                    className={`${inputClass} pl-11 [&::-webkit-search-cancel-button]:hidden`}
                  />
                  {query && (
                    <IconButton label="Kosongkan carian" onClick={() => setQuery('')} className="absolute right-0.5 top-0.5"><X size={18} /></IconButton>
                  )}
                </div>
                <div role="group" aria-label="Tapis ikut label" className="flex gap-2">
                  {filters.map((f) => (
                    <motion.button
                      key={f.value}
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      aria-pressed={filter === f.value}
                      onClick={() => setFilter(f.value)}
                      className={`min-h-11 rounded-full border px-4 font-semibold transition-colors ${filter === f.value ? 'border-ink bg-ink text-canvas' : 'border-line text-muted'}`}
                    >
                      {f.text}
                    </motion.button>
                  ))}
                </div>
              </div>
            )}

            {due && (
              <section aria-label="Peringatan backup" className="mb-5 rounded-2xl bg-warn-soft p-4 text-warn">
                <p className="font-bold">{settings.lastBackupAt ? 'Masa untuk backup semula' : 'QR anda belum ada backup'}</p>
                <p className="mt-1 text-[0.95rem] leading-snug">Jika telefon hilang atau data pelayar dipadam, QR ini tidak dapat dipulihkan tanpa fail backup.</p>
                <div className="mt-3 flex gap-5 font-bold">
                  <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => go('tetapan')}>Buat backup</button>
                  <button type="button" className="min-h-11" onClick={() => void updateSettings({ snoozedUntil: snoozeUntil() })}>Nanti</button>
                </div>
              </section>
            )}

            <ul>
              <AnimatePresence initial={first.current} mode="popLayout">
                {shown.map((card, i) => (
                  <motion.li
                    key={card.id}
                    layout
                    initial={{ opacity: 0, y: first.current ? 160 : 40 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 32, delay: first.current ? Math.min(i, 7) * 0.05 : 0 }}
                    // Kad pertama dipaparkan penuh; selebihnya bertindih seperti dalam dompet.
                    className={`relative ${i === 0 ? 'mb-4' : i === 1 ? '' : 'mt-[calc(80px_-_63.05%)]'}`}
                    style={{ zIndex: i }}
                  >
                    <motion.button
                      type="button"
                      data-card={card.id}
                      whileTap={{ scale: 0.97, y: -4 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 28 }}
                      onClick={() => go(`qr/${card.id}`)}
                      aria-label={`Papar QR ${card.owner}, ${card.bank}`}
                      className="block w-full rounded-[4.5%/7.1%] text-left"
                    >
                      <CardFace card={card} primary={card.id === settings.primaryId} showQr={i === 0 || i === shown.length - 1} covered={i > 0 && i < shown.length - 1} tag={cards.some((o) => o.id !== card.id && o.bank === card.bank)} />
                    </motion.button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>

            {shown.length === 0 && (
              <div className="py-12 text-center">
                <p className="font-semibold">Tiada QR yang sepadan.</p>
                <Button tone="ghost" onClick={reset}>Papar semua QR</Button>
              </div>
            )}
          </>
        )}
      </main>

      {cards.length > 0 && (
        <div className="pb-safe px-safe pointer-events-none fixed inset-x-0 bottom-0 z-20 mx-auto max-w-lg bg-linear-to-t from-canvas from-60% to-transparent pt-8">
          <Button tone="accent" onClick={() => go('tambah')} className="pointer-events-auto w-full text-lg">
            <Plus size={22} /> Tambah QR
          </Button>
        </div>
      )}
    </div>
  )
}

const sample = { owner: 'Nama anda', label: 'peribadi' as const, image: new ArrayBuffer(0), imageType: 'image/png', readable: true }

function Empty() {
  const installed = isStandalone()
  return (
    <div>
      <div aria-hidden className="pointer-events-none">
        {[
          { bank: 'Maybank', color: '#FFC83D' },
          { bank: "Touch 'n Go eWallet", color: '#0F5EC4' },
          { bank: 'Bank Islam', color: '#A3123F' },
        ].map((b, i) => (
          <motion.div
            key={b.bank}
            initial={{ opacity: 0, y: 140 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 28, delay: i * 0.08 }}
            className={i ? 'mt-[calc(68px_-_63.05%)]' : ''}
          >
            <CardFace card={{ ...sample, ...b }} covered={i < 2} />
          </motion.div>
        ))}
      </div>
      <h2 className="mt-8 text-2xl font-extrabold leading-tight">Semua QR bayaran anda dalam satu dompet</h2>
      <p className="mt-2 text-muted">Simpan kod QR bank dan e-wallet, tunjuk untuk diimbas, atau kongsi ke WhatsApp. Semuanya kekal dalam telefon ini.</p>
      {installed ? (
        <Button tone="accent" onClick={() => go('tambah')} className="mt-6 w-full text-lg"><Plus size={22} /> Tambah QR</Button>
      ) : (
        <>
          <p className="mt-5 rounded-2xl bg-warn-soft px-4 py-3 text-[0.95rem] leading-snug text-warn">
            <strong>Pasang app dahulu, baru tambah QR.</strong> Simpanan dalam pelayar dan dalam app boleh berasingan, terutama pada iPhone. QR yang ditambah di sini mungkin tidak muncul dalam app.
          </p>
          <Button tone="accent" onClick={() => go('pasang')} className="mt-4 w-full text-lg">Lihat cara pasang</Button>
          <Button onClick={() => go('tambah')} className="mt-3 w-full">Tambah QR tanpa pasang</Button>
        </>
      )}
      <Button tone="ghost" onClick={() => go('tetapan')} className="mt-1 w-full">Pulihkan dari backup</Button>
    </div>
  )
}
