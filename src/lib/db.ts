import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { defaultSettings, type QrCard, type Settings } from './types'

interface Schema extends DBSchema {
  cards: { key: string; value: QrCard }
  settings: { key: string; value: Settings }
}

let opening: Promise<IDBPDatabase<Schema>> | null = null

function db() {
  opening ??= openDB<Schema>('dompetqr', 1, {
    upgrade(d) {
      d.createObjectStore('cards', { keyPath: 'id' })
      d.createObjectStore('settings')
    },
    // iOS boleh memutuskan sambungan apabila app lama di latar belakang.
    terminated() {
      opening = null
    },
  }).catch((e) => {
    opening = null
    throw e
  })
  return opening
}

export async function loadAll(): Promise<{ cards: QrCard[]; settings: Settings }> {
  const d = await db()
  const [cards, settings] = await Promise.all([d.getAll('cards'), d.get('settings', 'app')])
  return { cards: cards.sort((a, b) => a.order - b.order), settings: { ...defaultSettings, ...settings } }
}

/** Tulis kad dan tetapan dalam satu transaksi: semuanya jadi, atau tiada yang jadi. */
export async function commit(change: { put?: QrCard[]; remove?: string[]; clear?: boolean; settings: Settings }) {
  const d = await db()
  const tx = d.transaction(['cards', 'settings'], 'readwrite')
  const cards = tx.objectStore('cards')
  const work: Promise<unknown>[] = []
  if (change.clear) work.push(cards.clear())
  for (const id of change.remove ?? []) work.push(cards.delete(id))
  for (const c of change.put ?? []) work.push(cards.put(c))
  work.push(tx.objectStore('settings').put(change.settings, 'app'))
  await Promise.all([...work, tx.done])
}

export async function saveSettings(settings: Settings) {
  await (await db()).put('settings', settings, 'app')
}
