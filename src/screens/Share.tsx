import { Copy, Download, RotateCcw, Share2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Button, Field, inputClass, Notice, Screen, Segmented, toast } from '../components/ui'
import { buildMessage, formatAmount } from '../lib/message'
import { canShareFile, copyText, download } from '../lib/platform'
import { back } from '../lib/router'
import { plainFile, shareCardFile } from '../lib/shareCard'
import type { QrCard } from '../lib/types'

export function Share({ card }: { card: QrCard }) {
  const [format, setFormat] = useState<'kad' | 'qr'>(card.framed ? 'qr' : 'kad')
  const [cardFile, setCardFile] = useState<File | null>(null)
  const [failed, setFailed] = useState(false)
  const [amount, setAmount] = useState('')
  const [reference, setReference] = useState('')
  const [edited, setEdited] = useState<string | null>(null)

  // Fail mesti siap SEBELUM butang ditekan: iOS menolak navigator.share
  // jika ada kerja async antara sentuhan dan panggilan share.
  useEffect(() => {
    let live = true
    setCardFile(null)
    setFailed(false)
    shareCardFile(card).then((f) => live && setCardFile(f), () => live && setFailed(true))
    return () => {
      live = false
    }
  }, [card])

  const plain = card.framed ? 'Gambar asal' : 'QR sahaja'
  const original = useMemo(() => plainFile(card), [card])
  const file = format === 'kad' ? cardFile : original
  const auto = buildMessage({ owner: card.owner, bank: card.bank, amount, reference })
  const text = edited ?? auto
  const withFile = !!file && canShareFile(file)
  const withText = !!file && canShareFile(file, text)
  const supported = canShareFile(original)

  const [preview, setPreview] = useState<string>()
  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const share = () => {
    if (!file) return
    navigator.share(withText && text ? { files: [file], text } : { files: [file] }).catch((e: DOMException) => {
      if (e.name !== 'AbortError') toast('Kongsi tidak berjaya. Muat turun gambar dan hantar sendiri.')
    })
  }
  const copy = async () => toast((await copyText(text)) ? 'Mesej disalin.' : 'Mesej gagal disalin. Tekan lama pada mesej untuk salin.')
  const save = () => {
    if (!file) return
    download(file)
    toast('Gambar dimuat turun.')
  }

  return (
    <Screen
      title="Kongsi QR"
      onClose={back}
      footer={
        <div className="grid gap-3">
          {supported ? (
            <>
              <Button tone="accent" disabled={!withFile} onClick={share} className="w-full text-lg"><Share2 size={20} /> {file || failed ? 'Kongsi' : 'Menyediakan gambar…'}</Button>
              <div className="grid grid-cols-2 gap-3">
                <Button onClick={() => void copy()}><Copy size={18} /> Salin mesej</Button>
                <Button onClick={save} disabled={!file}><Download size={18} /> Muat turun</Button>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <Button tone="accent" onClick={save} disabled={!file}><Download size={18} /> Muat turun</Button>
              <Button onClick={() => void copy()}><Copy size={18} /> Salin mesej</Button>
            </div>
          )}
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-5">
        <Segmented label="Gambar untuk dikongsi" value={format} onChange={setFormat} options={card.framed ? [{ value: 'qr', text: plain }, { value: 'kad', text: 'Kad lengkap' }] : [{ value: 'kad', text: 'Kad lengkap' }, { value: 'qr', text: plain }]} />
        <div className="grid h-[38dvh] min-h-56 place-items-center">
          {failed && format === 'kad' ? (
            <Notice>Kad gagal dijana. Pilih “{plain}” untuk kongsi gambar asal.</Notice>
          ) : (
            file && preview && <img src={preview} alt={format === 'kad' ? `Kad QR ${card.bank} untuk ${card.owner}` : 'Gambar QR asal'} className="max-h-[38dvh] max-w-full rounded-2xl object-contain shadow-lg" />
          )}
        </div>
        {!supported && (
          <Notice>Pelayar ini tidak boleh kongsi gambar terus. Muat turun gambar, salin mesej, kemudian hantar dalam WhatsApp.</Notice>
        )}
        {!card.readable && <Notice>Kod ini tidak dapat dibaca semasa disimpan. Uji imbas dahulu sebelum kongsi.</Notice>}

        <div className="grid grid-cols-2 gap-3">
          <Field label="Jumlah (RM)" error={amount.trim() && !formatAmount(amount) ? 'Contoh: 25.50' : undefined}>
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} maxLength={12} placeholder="Jika perlu" className={inputClass} />
          </Field>
          <Field label="Rujukan">
            <input value={reference} onChange={(e) => setReference(e.target.value)} maxLength={60} placeholder="Jika perlu" className={inputClass} />
          </Field>
        </div>

        <div>
          <Field label="Mesej" hint="WhatsApp kadang-kadang hanya menerima gambar. Jika mesej tidak muncul, salin dan tampal.">
            <textarea value={text} onChange={(e) => setEdited(e.target.value)} rows={7} className={`${inputClass} resize-y leading-snug`} />
          </Field>
          {edited !== null && edited !== auto && (
            <Button tone="ghost" onClick={() => setEdited(null)} className="-ml-4 text-sm"><RotateCcw size={16} /> Guna mesej automatik semula</Button>
          )}
        </div>
      </div>
    </Screen>
  )
}
