import { Star, TriangleAlert } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { initialsOf } from '../lib/banks'
import { cardBlob } from '../lib/shareCard'
import { labelText, type QrCard } from '../lib/types'
import { textOn, weaveCss, weaveFor } from '../lib/weave'

export function useImageUrl(card: Pick<QrCard, 'image' | 'imageType'> | null): string | undefined {
  const [url, setUrl] = useState<string>()
  const image = card?.image
  const type = card?.imageType
  useEffect(() => {
    if (!image || !type) return setUrl(undefined)
    const next = URL.createObjectURL(cardBlob({ image, imageType: type }))
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [image, type])
  return url
}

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

type Face = Pick<QrCard, 'bank' | 'color' | 'owner' | 'label' | 'image' | 'imageType' | 'readable'>

/** Muka kad. Jalur atas kekal nampak apabila kad bertindih dalam timbunan. */
export function CardFace({ card, primary, showQr }: { card: Face; primary?: boolean; showQr?: boolean }) {
  const face = useFace(card.bank, card.color)
  const url = useImageUrl(showQr ? card : null)
  return (
    <div
      style={face}
      className="relative h-52 overflow-hidden rounded-3xl px-5 shadow-[0_-1px_0_rgba(255,255,255,0.35)_inset,0_-6px_18px_rgba(37,19,31,0.16)]"
    >
      <div className="flex h-19 items-center gap-3.5">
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
        <span className="absolute bottom-4 right-4 grid size-28 place-items-center rounded-2xl bg-white p-1.5">
          <img src={url} alt="" draggable={false} className="size-full object-contain" />
        </span>
      )}
    </div>
  )
}
