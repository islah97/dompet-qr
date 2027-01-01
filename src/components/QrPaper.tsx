import { TriangleAlert } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { initialsOf, logoOf } from '../lib/banks'
import { cardBlob } from '../lib/shareCard'
import { labelText, type QrCard } from '../lib/types'
import { textOn, weaveCss, weaveFor } from '../lib/weave'

export function useImageUrl({ image, imageType }: Pick<QrCard, 'image' | 'imageType'>): string | undefined {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    const next = URL.createObjectURL(cardBlob({ image, imageType }))
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [image, imageType])
  return url
}

export function useFace(bank: string, color: string) {
  return useMemo(
    () => ({ backgroundColor: color, color: textOn(color), ...weaveCss(weaveFor(bank, color)) }),
    [bank, color],
  )
}

/** Logo bank, atau huruf awal bagi bank yang ditaip sendiri. Saiz datang daripada `className`. */
export function Mark({ bank, color, className = '' }: { bank: string; color: string; className?: string }) {
  const logo = logoOf(bank)
  return (
    <span aria-hidden style={logo ? undefined : { backgroundColor: color, color: textOn(color) }} className={`wide relative grid shrink-0 place-items-center overflow-hidden rounded-[22%] font-extrabold ${className}`}>
      {logo ? <img src={logo} alt="" draggable={false} className="size-full object-cover" /> : initialsOf(bank)}
      <span className="absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-black/12" />
    </span>
  )
}

/**
 * Isi papan QR. Gambar penuh dari app bank dipaparkan seadanya dan nama naik ke atas,
 * kerana gambar itu biasanya sudah mengandungi nama. Kod yang dipotong diberi nama besar di bawah.
 */
export function PaperFace({ card }: { card: Pick<QrCard, 'bank' | 'color' | 'owner' | 'label' | 'image' | 'imageType' | 'readable' | 'framed'> }) {
  const url = useImageUrl(card)
  const owner = card.owner || 'Nama pemilik'
  const bank = card.bank || 'Bank atau e-wallet'
  return (
    <>
      <span className="flex w-full min-w-0 items-center gap-2.5 pr-10">
        <Mark bank={card.bank} color={card.color} className="size-10 text-[0.7rem]" />
        <span className="min-w-0">
          <span className="line-clamp-2 font-bold leading-[1.15] wrap-break-word">{card.framed ? owner : bank}</span>
          <span className="block truncate text-xs leading-snug text-[#6e5a68]">{card.framed ? `${bank}, ${labelText[card.label]}` : labelText[card.label]}</span>
        </span>
      </span>
      <span className={`grid min-h-0 flex-1 place-items-center ${card.framed ? '-mx-1.5 -mb-1.5 pt-2.5' : '-mx-2.5'}`}>
        {url && <img src={url} alt="" draggable={false} className="size-full min-h-0 object-contain" />}
      </span>
      {!card.framed && (
        <span className={`line-clamp-2 w-full text-center font-extrabold leading-[1.15] text-balance wrap-break-word ${owner.length > 26 ? 'text-[0.95rem]' : 'text-xl'}`}>{owner}</span>
      )}
      {!card.readable && (
        <span className="mt-1 flex items-center justify-center gap-1.5 text-xs font-semibold text-[#7f4600]"><TriangleAlert size={14} /> Kod tidak dapat dibaca</span>
      )}
    </>
  )
}
