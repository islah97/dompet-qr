import { AnimatePresence, MotionConfig } from 'motion/react'
import { useEffect, useRef } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Button, toast, Toaster } from './components/ui'
import { back, go, goHome, parse, replace, useRoute } from './lib/router'
import { displayOrder, getState, load, useStore } from './lib/store'
import { useTheme } from './lib/theme'
import { Editor } from './screens/Editor'
import { FullView } from './screens/FullView'
import { Home } from './screens/Home'
import { Install } from './screens/Install'
import { Reorder } from './screens/Reorder'
import { Settings } from './screens/Settings'
import { Share } from './screens/Share'

function openPrimaryIfChosen() {
  const { status, settings, cards } = getState()
  const home = parse(location.hash).name === 'home'
  if (status === 'ready' && home && settings.openPrimary && cards.some((c) => c.id === settings.primaryId)) {
    go(`qr/${settings.primaryId}`)
  }
}

/** Buka QR utama semasa app dimulakan, dan juga apabila app dibuka semula dari latar belakang. */
function useOpenPrimary(ready: boolean) {
  const started = useRef(false)
  useEffect(() => {
    if (!ready || started.current) return
    started.current = true
    openPrimaryIfChosen()
  }, [ready])
  useEffect(() => {
    let hiddenAt = 0
    const onChange = () => {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now()
      else if (hiddenAt && Date.now() - hiddenAt > 60_000) openPrimaryIfChosen()
    }
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [])
}

function useUpdates() {
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      // App yang dipasang jarang dimuat semula, jadi semak versi baharu bila dibuka.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') registration?.update().catch(() => {})
      })
    },
  })
  useEffect(() => {
    if (needRefresh) toast('Versi baharu sudah sedia.', { text: 'Kemas kini', run: () => void updateServiceWorker(true) })
  }, [needRefresh, updateServiceWorker])
}

export function App() {
  const { status, cards, settings, activeId } = useStore()
  const route = useRoute()
  useOpenPrimary(status === 'ready')
  useUpdates()

  const ordered = displayOrder(cards, settings.primaryId)
  const target = 'id' in route ? ordered.find((c) => c.id === route.id) : undefined
  const shown = route.name === 'qr' ? target : undefined
  const over = route.name === 'qr' ? route.over : route.name === 'kongsi' || route.name === 'edit' ? route.name : undefined
  const front = ordered.find((c) => c.id === activeId) ?? ordered[0]
  useTheme(settings.theme, status === 'ready', route.name === 'home' ? (front?.color ?? '#7b1e4e') : shown && !over ? '#ffffff' : undefined)

  // Pautan ke QR yang sudah dipadam.
  const missing = status === 'ready' && 'id' in route && !target
  useEffect(() => {
    if (missing) replace('')
  }, [missing])

  if (status === 'loading') return null
  if (status === 'error') {
    return (
      <main className="pt-safe px-safe mx-auto grid min-h-dvh max-w-lg content-center gap-4">
        <h1 className="text-2xl font-extrabold">Simpanan tidak dapat dibuka</h1>
        <p className="text-muted">
          Pelayar ini menyekat simpanan dalam peranti. Matikan mod persendirian (Private/Incognito), tutup tab DompetQR lain, kemudian cuba lagi.
        </p>
        <Button tone="accent" onClick={() => void load()}>Cuba lagi</Button>
      </main>
    )
  }

  return (
    <MotionConfig reducedMotion="user">
      <div inert={route.name !== 'home'}>
        <Home />
      </div>
      <AnimatePresence>
        {shown && (
          <div key="qr" inert={!!over}>
            <FullView card={shown} cards={ordered} />
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {target && over === 'kongsi' && <Share key="kongsi" card={target} />}
        {target && over === 'edit' && <Editor key="edit" card={target} onDone={back} onDeleted={goHome} />}
        {route.name === 'tambah' && <Editor key="tambah" onDone={goHome} />}
        {route.name === 'tetapan' && <Settings key="tetapan" />}
        {route.name === 'pasang' && <Install key="pasang" />}
        {route.name === 'susun' && <Reorder key="susun" />}
      </AnimatePresence>
      <Toaster />
    </MotionConfig>
  )
}
