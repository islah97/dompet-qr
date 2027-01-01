import { Check, ChevronDown, CreditCard, Crop, ImageUp, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { ArtCropper, type Art } from '../components/ArtCropper'
import { BankPicker } from '../components/BankPicker'
import { Cropper, type CropResult } from '../components/Cropper'
import { Button, Confirm, Field, inputClass, Notice, Screen, Segmented, toast, Toggle } from '../components/ui'
import { CardFace, Mark } from '../components/WalletCard'
import { colorFor, findBank, swatches } from '../lib/banks'
import { readSource } from '../lib/image'
import { isStandalone } from '../lib/platform'
import { back, go } from '../lib/router'
import { deleteCard, saveCard, useStore } from '../lib/store'
import { cardBlob } from '../lib/shareCard'
import type { Label, QrCard } from '../lib/types'
import { textOn } from '../lib/weave'

interface Picture {
  image: ArrayBuffer
  imageType: string
  readable: boolean
}

export function Editor({ card, onDone, onDeleted }: { card?: QrCard; onDone: () => void; onDeleted?: () => void }) {
  const { cards, settings } = useStore()
  const wasPrimary = !!card && settings.primaryId === card.id
  const [picture, setPicture] = useState<Picture | null>(card ?? null)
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
  const [art, setArt] = useState<Art | null>(card?.art && card.artType ? { art: card.art, artType: card.artType } : null)
  const [artSource, setArtSource] = useState<HTMLCanvasElement | null>(null)
  const [artError, setArtError] = useState('')
  const artFile = useRef<HTMLInputElement>(null)

  const changed = card
    ? picture !== card || bank !== card.bank || color !== card.color || owner !== card.owner || label !== card.label || primary !== wasPrimary || art?.art !== card.art
    : !!picture || !!source
  const close = () => (changed ? setSheet('buang') : back())

  const openImage = async (blob: Blob) => {
    setOpening(true)
    setImageError('')
    try {
      setSource(await readSource(blob))
    } catch {
      setImageError('Gambar ini tidak dapat dibuka. Cuba tangkap layar (screenshot) kod QR itu, kemudian pilih gambar tersebut.')
    } finally {
      setOpening(false)
    }
  }

  const onCropped = async ({ blob, readable }: CropResult) => {
    setPicture({ image: await blob.arrayBuffer(), imageType: blob.type, readable })
    setSource(null)
  }

  const openArt = async (blob: Blob) => {
    setArtError('')
    try {
      setArtSource(await readSource(blob))
    } catch {
      setArtError('Gambar ini tidak dapat dibuka. Cuba screenshot semula.')
    }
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
          ...art,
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

  const cropping = !!source || !!artSource
  const title = artSource ? 'Potong gambar kad' : source ? 'Potong gambar' : card ? 'Edit QR' : 'Tambah QR'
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
      onClose={source ? () => setSource(null) : artSource ? () => setArtSource(null) : close}
      footer={
        picture && !cropping ? (
          <Button tone="accent" disabled={saving} onClick={() => void save()} className="w-full text-lg">
            {card ? 'Simpan perubahan' : 'Simpan QR'}
          </Button>
        ) : undefined
      }
    >
      {input}
      <input
        ref={artFile}
        type="file"
        accept="image/*"
        hidden
        data-testid="fail-kad"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) void openArt(f)
        }}
      />
      {artSource ? (
        <ArtCropper
          source={artSource}
          onCancel={() => setArtSource(null)}
          onDone={(next, average) => {
            setArt(next)
            setColor(average)
            setArtSource(null)
          }}
        />
      ) : source ? (
        <Cropper source={source} onDone={(r) => void onCropped(r)} onCancel={() => setSource(null)} />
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
            <span className="max-w-xs text-[0.95rem] text-muted">Gambar penuh pun boleh. Kod QR akan dicari dan dipotong secara automatik.</span>
          </button>
          {imageError && <p role="alert" className="font-medium text-danger">{imageError}</p>}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          <div>
            <CardFace
              card={{ bank, color, owner, label, image: picture.image, imageType: picture.imageType, readable: picture.readable, ...art }}
              primary={primary}
              showQr
            />
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Button onClick={choose} disabled={opening}><ImageUp size={18} /> Ganti gambar</Button>
              <Button onClick={() => void openImage(cardBlob(picture))} disabled={opening}><Crop size={18} /> Potong/putar</Button>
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
            <span className="mb-2 block font-semibold">Warna kad</span>
            <div role="radiogroup" aria-label="Warna kad" className="flex flex-wrap gap-2.5">
              {[...new Set([...palette, color])].map((c, i) => (
                <button key={c} type="button" role="radio" aria-checked={c === color} aria-label={`Warna ${i + 1}`} onClick={() => setColor(c)} style={{ backgroundColor: c, color: textOn(c) }} className="grid size-11 place-items-center rounded-full">
                  {c === color && <Check size={20} strokeWidth={3} />}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="mb-1 block font-semibold">Gambar kad</span>
            <p className="mb-3 text-sm text-muted">
              Screenshot kad anda dari laman atau app bank. Gambar kekal dalam telefon ini dan tidak ikut bila QR dikongsi. Jangan guna gambar yang menunjukkan nombor kad atau CVV.
            </p>
            <div className={art ? 'grid grid-cols-2 gap-3' : 'grid'}>
              <Button onClick={() => artFile.current?.click()}><CreditCard size={18} /> {art ? 'Tukar gambar' : 'Pilih gambar kad'}</Button>
              {art && <Button tone="danger" onClick={() => { setArt(null); if (bank) setColor(colorFor(bank)) }}><Trash2 size={18} /> Buang gambar</Button>}
            </div>
            {artError && <p role="alert" className="mt-2 font-medium text-danger">{artError}</p>}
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
