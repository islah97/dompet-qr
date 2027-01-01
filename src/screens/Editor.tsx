import { Check, ChevronDown, Crop, ImageUp, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { BankPicker } from '../components/BankPicker'
import { Cropper } from '../components/Cropper'
import { Button, Confirm, Field, inputClass, Notice, Screen, Segmented, toast, Toggle } from '../components/ui'
import { Mark, PaperFace } from '../components/QrPaper'
import { colorFor, findBank, swatches } from '../lib/banks'
import { detect, readSource, straighten, toPicture, type Picture } from '../lib/image'
import { isStandalone } from '../lib/platform'
import { back, go } from '../lib/router'
import { deleteCard, saveCard, useStore } from '../lib/store'
import { cardBlob } from '../lib/shareCard'
import type { Label, QrCard } from '../lib/types'
import { textOn } from '../lib/weave'

/** Lebih tinggi daripada ini biasanya screenshot seluruh skrin, bukan gambar QR yang disimpan dari app bank. */
const screenshotRatio = 1.7

export function Editor({ card, onDone, onDeleted }: { card?: QrCard; onDone: () => void; onDeleted?: () => void }) {
  const { cards, settings } = useStore()
  const wasPrimary = !!card && settings.primaryId === card.id
  const [picture, setPicture] = useState<Omit<Picture, 'framed'> & { framed?: boolean } | null>(card ?? null)
  const [source, setSource] = useState<HTMLCanvasElement | null>(null)
  const [bank, setBank] = useState(card?.bank ?? '')
  const [color, setColor] = useState(card?.color ?? '#4A4350')
  const [owner, setOwner] = useState(card?.owner ?? '')
  const [label, setLabel] = useState<Label>(card?.label ?? 'peribadi')
  const [primary, setPrimary] = useState(card ? wasPrimary : cards.length === 0)
  const [sheet, setSheet] = useState<'bank' | 'padam' | 'buang' | null>(null)
  const [opening, setOpening] = useState(false)
  const [imageError, setImageError] = useState('')
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)
  const file = useRef<HTMLInputElement>(null)

  const changed = card
    ? picture !== card || bank !== card.bank || color !== card.color || owner !== card.owner || label !== card.label || primary !== wasPrimary
    : !!picture || !!source
  const close = () => (changed ? setSheet('buang') : back())

  const openImage = async (blob: Blob, crop = false) => {
    setOpening(true)
    setImageError('')
    try {
      const image = await readSource(blob)
      const found = crop ? null : await detect(image)
      const fix = found && straighten(found.angle)
      // Gambar dari app bank yang tegak dan boleh dibaca diguna terus, tanpa dipotong.
      if (fix && !fix.turns && !fix.tilt && image.height <= image.width * screenshotRatio) setPicture(await toPicture(image))
      else setSource(image)
    } catch {
      setImageError('Gambar ini tidak dapat dibuka. Cuba tangkap layar (screenshot) kod QR itu, kemudian pilih gambar tersebut.')
    } finally {
      setOpening(false)
    }
  }

  const onCropped = (next: Picture) => {
    setPicture(next)
    setSource(null)
  }

  const pickBank = (name: string) => {
    setBank(name)
    setColor(colorFor(name))
    setSheet(null)
  }

  const save = async () => {
    setTried(true)
    if (!picture || !bank || !owner.trim()) return
    setSaving(true)
    const now = Date.now()
    try {
      await saveCard(
        {
          id: card?.id ?? crypto.randomUUID(),
          bank, color, label,
          owner: owner.trim().replace(/\s+/g, ' '),
          image: picture.image, imageType: picture.imageType, readable: picture.readable,
          ...(picture.framed && { framed: true }),
          order: card?.order ?? cards.reduce((m, c) => Math.max(m, c.order + 1), 0),
          createdAt: card?.createdAt ?? now,
          updatedAt: now,
        },
        { primary },
      )
      toast(card ? 'Perubahan disimpan.' : 'QR disimpan dalam dompet.')
      onDone()
    } catch (e) {
      console.error(e)
      toast('QR gagal disimpan. Simpanan telefon mungkin penuh; kosongkan ruang dan cuba lagi.')
      setSaving(false)
    }
  }

  const title = source ? 'Potong gambar' : card ? 'Edit QR' : 'Tambah QR'
  const input = (
    <input
      ref={file}
      type="file"
      accept="image/*"
      hidden
      data-testid="fail-gambar"
      onChange={(e) => {
        const f = e.target.files?.[0]
        e.target.value = ''
        if (f) void openImage(f)
      }}
    />
  )
  const choose = () => file.current?.click()
  const usual = findBank(bank)?.color
  const palette = [...new Set([...(usual ? [usual] : []), ...swatches])]

  return (
    <Screen
      title={title}
      onClose={source ? () => setSource(null) : close}
      footer={
        picture && !source ? (
          <Button tone="accent" disabled={saving} onClick={() => void save()} className="w-full text-lg">
            {card ? 'Simpan perubahan' : 'Simpan QR'}
          </Button>
        ) : undefined
      }
    >
      {input}
      {source ? (
        <Cropper source={source} onDone={onCropped} onCancel={() => setSource(null)} />
      ) : !picture ? (
        <div className="grid grid-cols-1 gap-4">
          {!isStandalone() && (
            <Notice>
              <strong>App belum dipasang.</strong> QR yang ditambah dalam pelayar mungkin tidak muncul dalam app selepas dipasang.{' '}
              <button type="button" className="font-bold underline underline-offset-4" onClick={() => go('pasang')}>Lihat cara pasang</button>
            </Notice>
          )}
          <button type="button" onClick={choose} disabled={opening} className="grid min-h-64 place-content-center justify-items-center gap-3 rounded-3xl border-2 border-dashed border-muted/60 bg-surface p-6 text-center">
            <ImageUp size={40} className="text-accent" />
            <span className="text-lg font-bold">{opening ? 'Membuka gambar…' : 'Pilih gambar QR dari galeri'}</span>
            <span className="max-w-xs text-[0.95rem] text-muted">Guna gambar QR yang disimpan dari app bank. Ia dipaparkan sama seperti asal.</span>
          </button>
          {imageError && <p role="alert" className="font-medium text-danger">{imageError}</p>}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          <div>
            <div className="mx-auto flex aspect-[0.74] w-[min(100%,17rem)] flex-col rounded-[1.75rem] bg-white p-4 text-[#25131f] shadow-[0_10px_30px_-12px_rgba(20,0,14,0.4)] ring-1 ring-black/8">
              <PaperFace card={{ bank, color, owner, label, image: picture.image, imageType: picture.imageType, readable: picture.readable, framed: picture.framed }} />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Button onClick={choose} disabled={opening}><ImageUp size={18} /> Ganti gambar</Button>
              <Button onClick={() => void openImage(cardBlob(picture), true)} disabled={opening}><Crop size={18} /> Potong/putar</Button>
            </div>
            {imageError && <p role="alert" className="mt-2 font-medium text-danger">{imageError}</p>}
          </div>
          {!picture.readable && (
            <Notice><strong>Kod QR tidak dapat dibaca.</strong> Anda masih boleh simpan, tetapi uji imbas dahulu sebelum guna dengan pelanggan.</Notice>
          )}

          <div>
            <span id="bank-label" className="mb-1.5 block font-semibold">Bank atau e-wallet</span>
            <button type="button" aria-describedby="bank-label" onClick={() => setSheet('bank')} className={`${inputClass} flex items-center gap-3 text-left`}>
              {bank ? (
                <>
                  <Mark bank={bank} color={color} className="h-8 min-w-10 px-1.5 text-xs" />
                  <span className="min-w-0 grow truncate">{bank}</span>
                </>
              ) : (
                <span className="grow text-muted">Pilih atau taip sendiri</span>
              )}
              <ChevronDown size={20} className="shrink-0 text-muted" />
            </button>
            {tried && !bank && <p role="alert" className="mt-1.5 text-sm font-medium text-danger">Pilih bank atau e-wallet.</p>}
          </div>

          <Field label="Nama pemilik" hint="Sama seperti nama yang keluar bila kod diimbas." error={tried && !owner.trim() ? 'Isi nama pemilik akaun.' : undefined}>
            <input value={owner} onChange={(e) => setOwner(e.target.value)} maxLength={80} autoComplete="off" autoCapitalize="words" placeholder="Contoh: Siti Aminah binti Ali" className={inputClass} />
          </Field>

          <div>
            <span className="mb-1.5 block font-semibold">Label</span>
            <Segmented label="Label" value={label} onChange={setLabel} options={[{ value: 'peribadi', text: 'Peribadi' }, { value: 'bisnes', text: 'Bisnes' }]} />
          </div>

          <div>
            <span className="mb-2 block font-semibold">Warna latar</span>
            <div role="radiogroup" aria-label="Warna latar" className="flex flex-wrap gap-2.5">
              {[...new Set([...palette, color])].map((c, i) => (
                <button key={c} type="button" role="radio" aria-checked={c === color} aria-label={`Warna ${i + 1}`} onClick={() => setColor(c)} style={{ backgroundColor: c, color: textOn(c) }} className="grid size-11 place-items-center rounded-full">
                  {c === color && <Check size={20} strokeWidth={3} />}
                </button>
              ))}
            </div>
          </div>

          <Toggle checked={primary} onChange={setPrimary} title="Jadikan QR utama" hint="Dipaparkan paling depan dalam dompet." />

          {card && (
            <Button tone="danger" onClick={() => setSheet('padam')}><Trash2 size={18} /> Padam QR</Button>
          )}
        </div>
      )}

      <BankPicker open={sheet === 'bank'} onClose={() => setSheet(null)} onPick={pickBank} />
      <Confirm
        open={sheet === 'buang'}
        title={card ? 'Buang perubahan?' : 'Buang QR ini?'}
        body={card ? 'Perubahan yang belum disimpan akan hilang.' : 'QR ini belum disimpan dalam dompet.'}
        action="Buang"
        onClose={() => setSheet(null)}
        onConfirm={back}
      />
      {card && (
        <Confirm
          open={sheet === 'padam'}
          title="Padam QR ini?"
          body={`QR ${card.bank} untuk ${card.owner} akan dipadam dari telefon ini. Ia hanya boleh dipulihkan jika ada dalam fail backup.`}
          action="Padam"
          onClose={() => setSheet(null)}
          onConfirm={async () => {
            try {
              await deleteCard(card.id)
              toast('QR dipadam.')
              onDeleted?.()
            } catch {
              toast('QR gagal dipadam. Cuba lagi.')
            }
          }}
        />
      )}
    </Screen>
  )
}
