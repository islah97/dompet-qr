import { useEffect, useState } from 'react'

/** Kekalkan skrin hidup selagi komponen dipaparkan. Diminta semula apabila app kembali ke hadapan. */
export function useWakeLock(): boolean {
  const [active, setActive] = useState(false)
  useEffect(() => {
    if (!('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let stopped = false
    const request = async () => {
      if (stopped || document.visibilityState !== 'visible' || (lock && !lock.released)) return
      try {
        const next = await navigator.wakeLock.request('screen')
        if (stopped) return void next.release()
        lock = next
        setActive(true)
        next.addEventListener('release', () => lock === next && setActive(false))
      } catch {
        // Ditolak, contohnya kerana mod jimat bateri.
        setActive(false)
      }
    }
    void request()
    document.addEventListener('visibilitychange', request)
    // Sesetengah pelayar hanya benarkan selepas sentuhan.
    addEventListener('pointerup', request)
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', request)
      removeEventListener('pointerup', request)
      void lock?.release()
    }
  }, [])
  return active
}
