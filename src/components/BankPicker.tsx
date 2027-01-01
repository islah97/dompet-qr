import { Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { banks, colorFor, findBank } from '../lib/banks'
import { inputClass, Sheet } from './ui'
import { Mark } from './WalletCard'

export function BankPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (name: string) => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Bank atau e-wallet" tall>
      <List onPick={onPick} />
    </Sheet>
  )
}

function List({ onPick }: { onPick: (name: string) => void }) {
  const [query, setQuery] = useState('')
  const typed = query.trim()
  const found = banks.filter((b) => `${b.name} ${b.initials}`.toLowerCase().includes(typed.toLowerCase()))
  const groups = [
    { title: 'Bank', items: found.filter((b) => b.kind === 'bank') },
    { title: 'E-wallet', items: found.filter((b) => b.kind === 'ewallet') },
  ]
  return (
    <>
      <div className="relative shrink-0 p-0.5">
        <Search size={20} aria-hidden className="absolute left-4 top-4 text-muted" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} maxLength={40} placeholder="Cari, atau taip nama sendiri" aria-label="Cari atau taip nama bank" className={`${inputClass} pl-11`} />
      </div>
      <div className="mt-3 min-h-0 grow overflow-y-auto overscroll-contain pb-4">
        {typed && !findBank(typed) && (
          <button type="button" onClick={() => onPick(typed)} className="mb-2 flex min-h-14 w-full items-center gap-3 rounded-xl border border-dashed border-muted px-3 text-left font-semibold">
            <Mark bank={typed} color={colorFor(typed)} className="h-10 w-12 text-sm" />
            <span className="min-w-0 grow truncate">Guna “{typed}”</span>
            <Plus size={20} className="text-muted" />
          </button>
        )}
        {groups.map((g) => g.items.length > 0 && (
          <section key={g.title} className="mb-4">
            <h3 className="mb-1 text-sm font-semibold text-muted">{g.title}</h3>
            <ul>
              {g.items.map((b) => (
                <li key={b.name}>
                  <button type="button" onClick={() => onPick(b.name)} className="flex min-h-14 w-full items-center gap-3 rounded-xl px-1 text-left font-semibold active:bg-surface">
                    <Mark bank={b.name} color={b.color} className="h-10 w-12 text-sm" />
                    {b.name}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}
