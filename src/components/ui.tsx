import { X } from 'lucide-react'
import { AnimatePresence, motion, type HTMLMotionProps } from 'motion/react'
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'

const press = { whileTap: { scale: 0.96 }, transition: { type: 'spring', stiffness: 600, damping: 30 } } as const

type ButtonProps = HTMLMotionProps<'button'> & { tone?: 'accent' | 'plain' | 'danger' | 'ghost' }

export function Button({ tone = 'plain', className = '', ...props }: ButtonProps) {
  const tones = {
    accent: 'bg-accent text-on-accent',
    plain: 'bg-surface text-ink border border-line',
    danger: 'bg-surface text-danger border border-line',
    ghost: 'text-accent',
  }
  return (
    <motion.button
      type="button"
      {...press}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-[clamp(0.75rem,4vw,1.25rem)] py-2.5 text-center font-semibold leading-tight disabled:opacity-45 ${tones[tone]} ${className}`}
      {...props}
    />
  )
}

export function IconButton({ label, className = '', ...props }: HTMLMotionProps<'button'> & { label: string }) {
  return (
    <motion.button
      type="button"
      {...press}
      whileTap={{ scale: 0.88 }}
      aria-label={label}
      title={label}
      className={`grid size-11 shrink-0 place-items-center rounded-full disabled:opacity-35 ${className}`}
      {...props}
    />
  )
}

/** Pindahkan fokus ke dalam skrin yang dibuka, pulangkan semula bila ditutup, dan tutup dengan Esc. */
function useDialog(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    ref.current?.focus({ preventScroll: true })
    const node = ref.current
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        close.current()
      }
    }
    node?.addEventListener('keydown', onKey)
    return () => {
      node?.removeEventListener('keydown', onKey)
      before?.focus?.({ preventScroll: true })
    }
  }, [])
  return ref
}

/** Skrin penuh yang masuk dari kanan. */
export function Screen({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const ref = useDialog(onClose)
  return (
    <motion.div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabIndex={-1}
      initial={{ x: '100%', opacity: 0.6 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: '100%', opacity: 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: 40 }}
      className="fixed inset-0 z-30 flex flex-col bg-canvas outline-none"
    >
      <header className="pt-safe px-safe mx-auto flex w-full max-w-lg items-center gap-2 pb-2">
        <h1 className="grow text-2xl font-extrabold">{title}</h1>
        <IconButton label="Tutup" onClick={onClose} className="-mr-2">
          <X />
        </IconButton>
      </header>
      <div className="grow overflow-y-auto overflow-x-hidden overscroll-contain">
        <div className="px-safe mx-auto w-full max-w-lg pb-8 pt-2">{children}</div>
      </div>
      {footer && (
        <footer className="pb-safe border-t border-line bg-canvas pt-3">
          <div className="px-safe mx-auto w-full max-w-lg">{footer}</div>
        </footer>
      )}
    </motion.div>
  )
}

/** Helaian dari bawah untuk pilihan dan pengesahan. */
export function Sheet({ open, title, onClose, children, tall }: { open: boolean; title: string; onClose: () => void; children: ReactNode; tall?: boolean }) {
  return <AnimatePresence>{open && <SheetBody {...{ title, onClose, children, tall }} />}</AnimatePresence>
}

function SheetBody({ title, onClose, children, tall }: { title: string; onClose: () => void; children: ReactNode; tall?: boolean }) {
  const ref = useDialog(onClose)
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <motion.div
        aria-hidden
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/55"
      />
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', stiffness: 420, damping: 42 }}
        className={`pb-safe relative flex w-full max-w-lg flex-col rounded-t-3xl bg-canvas outline-none ${tall ? 'h-[88dvh]' : 'max-h-[88dvh]'}`}
      >
        <div className="px-safe flex items-center gap-2 pb-1 pt-3">
          <h2 className="grow text-xl font-extrabold">{title}</h2>
          <IconButton label="Tutup" onClick={onClose} className="-mr-2">
            <X />
          </IconButton>
        </div>
        <div className="px-safe flex min-h-0 grow flex-col overflow-y-auto overflow-x-hidden overscroll-contain pb-2 pt-1">{children}</div>
      </motion.div>
    </div>
  )
}

export function Confirm({ open, title, body, action, onConfirm, onClose }: {
  open: boolean; title: string; body: string; action: string; onConfirm: () => void | Promise<void>; onClose: () => void
}) {
  const [busy, setBusy] = useState(false)
  return (
    <Sheet open={open} title={title} onClose={onClose}>
      <p className="text-muted">{body}</p>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button onClick={onClose}>Batal</Button>
        <Button
          tone="danger"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              await onConfirm()
            } finally {
              setBusy(false)
            }
          }}
        >
          {action}
        </Button>
      </div>
    </Sheet>
  )
}

export function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: { value: T; text: string }[]; onChange: (v: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col rounded-2xl border border-line bg-surface p-1">
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`relative min-h-11 rounded-xl px-2 font-semibold ${on ? 'text-on-accent' : 'text-muted'}`}
          >
            {on && (
              <motion.span
                layoutId={`seg-${label}`}
                className="absolute inset-0 rounded-xl bg-accent"
                transition={{ type: 'spring', stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative">{o.text}</span>
          </button>
        )
      })}
    </div>
  )
}

export function Toggle({ checked, onChange, title, hint, disabled }: {
  checked: boolean; onChange: (v: boolean) => void; title: string; hint?: string; disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex min-h-12 w-full items-center gap-4 text-left disabled:opacity-60"
    >
      <span className="min-w-0 grow">
        <span className="block font-semibold">{title}</span>
        {hint && <span className="mt-0.5 block text-sm text-muted">{hint}</span>}
      </span>
      <span className={`flex h-8 w-13 shrink-0 items-center rounded-full p-1 transition-colors ${checked ? 'justify-end bg-accent' : 'bg-muted/50'}`}>
        <motion.span layout transition={{ type: 'spring', stiffness: 600, damping: 34 }} className={`size-6 rounded-full ${checked ? 'bg-on-accent' : 'bg-surface'}`} />
      </span>
    </button>
  )
}

export const inputClass =
  'w-full min-h-12 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-ink placeholder:text-muted/80'

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-semibold">{label}</span>
      {children}
      {error ? (
        <span role="alert" className="mt-1.5 block text-sm font-medium text-danger">{error}</span>
      ) : (
        hint && <span className="mt-1.5 block text-sm text-muted">{hint}</span>
      )}
    </label>
  )
}

export function Notice({ tone = 'warn', children }: { tone?: 'warn' | 'ok'; children: ReactNode }) {
  return (
    <div className={`rounded-2xl px-4 py-3 text-[0.95rem] leading-snug ${tone === 'warn' ? 'bg-warn-soft text-warn' : 'bg-ok-soft text-ok'}`}>
      {children}
    </div>
  )
}

interface ToastItem {
  id: number
  text: string
  action?: { text: string; run: () => void }
}

let current: ToastItem | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function toast(text: string, action?: ToastItem['action']) {
  clearTimeout(timer)
  current = { id: Date.now(), text, action }
  // Toast dengan tindakan kekal sehingga pengguna memilih.
  if (!action) timer = setTimeout(dismiss, Math.max(2200, text.length * 65))
  emit()
}

function dismiss() {
  current = null
  emit()
}

export function Toaster() {
  const item = useSyncExternalStore((l) => {
    listeners.add(l)
    return () => listeners.delete(l)
  }, () => current)
  return (
    <div role="status" aria-live="polite" className="px-safe pointer-events-none fixed inset-x-0 top-0 z-60 mt-[calc(max(env(safe-area-inset-top),0.75rem)+3rem)] flex justify-center">
      <AnimatePresence mode="wait">
        {item && (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex max-w-md items-center gap-3 rounded-2xl bg-ink px-4 py-3 font-medium text-canvas shadow-xl"
          >
            {item.text}
            {item.action && (
              <>
                <button type="button" className="pointer-events-auto min-h-9 shrink-0 font-bold underline underline-offset-4" onClick={() => { item.action!.run(); dismiss() }}>
                  {item.action.text}
                </button>
                <button type="button" aria-label="Abaikan" className="pointer-events-auto grid size-9 shrink-0 place-items-center" onClick={dismiss}>
                  <X size={18} />
                </button>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
