import { Star, TriangleAlert } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { initialsOf } from '../lib/banks'
import { cardBlob } from '../lib/shareCard'
import { labelText, type QrCard } from '../lib/types'
import { textOn, weaveCss, weaveFor } from '../lib/weave'

function useBlobUrl(data?: ArrayBuffer, type?: string): string | undefined {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!data || !type) return setUrl(undefined)
    const next = URL.createObjectURL(cardBlob({ image: data, imageType: type }))
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [data, type])
  return url
}

export const useImageUrl = (card: Pick<QrCard, 'image' | 'imageType'> | null) => useBlobUrl(card?.image, card?.imageType)

/** Gambar kad yang dipilih pengguna, jika ada. */
export const useArtUrl = (card: Pick<QrCard, 'art' | 'artType'>) => useBlobUrl(card.art, card.artType)

export function useFace(bank: string, color: string) {
  return useMemo(
    () => ({ backgroundColor: color, color: textOn(color), ...weaveCss(weaveFor(bank, color)) }),
    [bank, color],
  )
}

export function Mark({ bank, color, className = '' }: { bank: string; color: string; className?: string }) {
  return (
    <span aria-hidden style={{ backgroundColor: color, color: textOn(color) }} className={`wide grid shrink-0 place-items-center rounded-xl font-extrabold ${className}`}>
      {initialsOf(bank)}
    </span>
  )
}

/** Lambang kecil: gambar kad jika ada, jika tidak huruf awal bank. */
export function Thumb({ card, className = '' }: { card: Pick<QrCard, 'bank' | 'color' | 'art' | 'artType'>; className?: string }) {
  const url = useArtUrl(card)
  if (!card.art) return <Mark bank={card.bank} color={card.color} className={className} />
  return <span aria-hidden className="block aspect-[1.586] w-16 shrink-0 overflow-hidden rounded-md shadow">{url && <img src={url} alt="" className="size-full object-cover" />}</span>
}

type Face = Pick<QrCard, 'bank' | 'color' | 'owner' | 'label' | 'image' | 'imageType' | 'readable' | 'art' | 'artType'>

/** Bentuk dan kilauan kad sebenar. */
const shape = 'relative aspect-[1.586] w-full overflow-hidden rounded-[4.5%/7.1%] shadow-[0_-6px_18px_rgba(37,19,31,0.18),0_2px_6px_rgba(37,19,31,0.16)]'
const gloss = <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] bg-linear-135 from-white/18 via-transparent via-45% to-black/10 ring-1 ring-inset ring-white/25" />

/**
 * Muka kad. Jalur atas kekal nampak apabila kad bertindih dalam timbunan.
 * `covered` bermaksud bahagian bawah kad ditutup oleh kad lain.
 */
export function CardFace({ card, primary, showQr, covered, tag }: { card: Face; primary?: boolean; showQr?: boolean; covered?: boolean; tag?: boolean }) {
  const face = useFace(card.bank, card.color)
  const art = useArtUrl(card)
  const url = useImageUrl(showQr && !card.art ? card : null)

  if (card.art) {
    return (
      <div style={{ backgroundColor: card.color }} className={shape}>
        {art && <img src={art} alt="" draggable={false} className="absolute inset-0 size-full object-cover" />}
        {gloss}
        {/* Kad dibiarkan bersih; label hanya bila perlu membezakan kad atau memberi amaran. */}
        {(tag || !card.readable) && (
          <span className={`absolute flex max-w-[55%] items-center gap-1.5 rounded-full bg-black/60 px-3 py-1 text-sm font-semibold text-white ${covered ? 'right-3 top-3' : 'bottom-3 left-3'}`}>
            {!card.readable && <TriangleAlert size={15} aria-label="Kod QR tidak dapat dibaca" className="shrink-0" />}
            {primary && <Star size={15} fill="currentColor" aria-label="QR utama" className="shrink-0" />}
            <span className="truncate">{card.owner || 'Nama pemilik'}</span>
          </span>
        )}
      </div>
    )
  }

  return (
    <div style={face} className={`${shape} px-5`}>
      {gloss}
      <div className="relative flex h-19 items-center gap-3.5">
        <span aria-hidden className="wide shrink-0 text-[1.75rem] font-extrabold leading-none tracking-tight">{initialsOf(card.bank)}</span>
        <span className="min-w-0 grow">
          <span className="block truncate text-[1.05rem] font-bold leading-tight">{card.owner || 'Nama pemilik'}</span>
          <span className="block truncate text-sm font-medium leading-snug">{card.bank || 'Bank atau e-wallet'}</span>
        </span>
        {!card.readable && <TriangleAlert size={20} aria-label="Kod QR tidak dapat dibaca" className="shrink-0" />}
        {primary && <Star size={20} fill="currentColor" aria-label="QR utama" className="shrink-0" />}
      </div>
      <span className="absolute bottom-4 left-5 text-sm font-semibold">{labelText[card.label]}</span>
      {url && (
        <span className="absolute bottom-3.5 right-3.5 grid aspect-square h-[52%] place-items-center rounded-2xl bg-white p-1.5">
          <img src={url} alt="" draggable={false} className="size-full object-contain" />
        </span>
      )}
    </div>
  )
}
