import { ChevronDown, ChevronUp, GripVertical, Star } from 'lucide-react'
import { Reorder as Motion, useDragControls } from 'motion/react'
import { useRef, useState } from 'react'
import { IconButton, Screen, toast } from '../components/ui'
import { Thumb } from '../components/WalletCard'
import { back } from '../lib/router'
import { reorder, useStore } from '../lib/store'
import type { QrCard } from '../lib/types'

export function Reorder() {
  const { cards, settings } = useStore()
  const [ids, setIds] = useState(() => cards.map((c) => c.id))
  const latest = useRef(ids)
  const update = (next: string[]) => {
    latest.current = next
    setIds(next)
  }
  const save = () => {
    if (latest.current.every((id, i) => cards[i]?.id === id)) return
    reorder(latest.current).catch(() => toast('Susunan gagal disimpan. Cuba lagi.'))
  }
  const shift = (from: number, by: number) => {
    const next = [...ids]
    next.splice(from + by, 0, ...next.splice(from, 1))
    update(next)
    save()
  }
  return (
    <Screen title="Susun semula" onClose={back}>
      <p className="mb-4 text-muted">
        Seret pemegang atau guna anak panah. Susunan disimpan terus.
        {settings.primaryId && ' QR utama sentiasa di depan.'}
      </p>
      <Motion.Group as="ul" axis="y" values={ids} onReorder={update} className="grid grid-cols-1 gap-2.5">
        {ids.map((id, i) => {
          const card = cards.find((c) => c.id === id)
          return card && (
            <Row key={id} card={card} primary={id === settings.primaryId} first={i === 0} last={i === ids.length - 1} onShift={(by) => shift(i, by)} onDrop={save} />
          )
        })}
      </Motion.Group>
    </Screen>
  )
}

function Row({ card, primary, first, last, onShift, onDrop }: {
  card: QrCard; primary: boolean; first: boolean; last: boolean; onShift: (by: number) => void; onDrop: () => void
}) {
  const controls = useDragControls()
  return (
    <Motion.Item
      value={card.id}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDrop}
      whileDrag={{ scale: 1.03, boxShadow: '0 12px 28px rgba(37,19,31,0.28)' }}
      className="relative flex items-center gap-2 rounded-2xl bg-surface py-2 pr-1"
    >
      <span aria-hidden onPointerDown={(e) => controls.start(e)} className="grid size-11 shrink-0 cursor-grab touch-none place-items-center text-muted"><GripVertical size={22} /></span>
      <span className="grid w-16 shrink-0 place-items-center"><Thumb card={card} className="h-10 w-12 text-sm" /></span>
      <span className="ml-1 min-w-0 grow select-none">
        <span className="flex items-center gap-1.5"><span className="truncate font-bold">{card.owner}</span>{primary && <Star size={15} fill="currentColor" aria-label="QR utama" className="shrink-0 text-accent" />}</span>
        <span className="block truncate text-sm text-muted">{card.bank}</span>
      </span>
      <IconButton label={`Naikkan ${card.bank}, ${card.owner}`} disabled={first} onClick={() => onShift(-1)} className="-mr-2"><ChevronUp /></IconButton>
      <IconButton label={`Turunkan ${card.bank}, ${card.owner}`} disabled={last} onClick={() => onShift(1)}><ChevronDown /></IconButton>
    </Motion.Item>
  )
}
