import { useSyncExternalStore } from 'react'
import type { Backup } from './backup'
import { withoutArt } from './banks'
import * as db from './db'
import { defaultSettings, type QrCard, type Settings } from './types'

export interface State {
  status: 'loading' | 'ready' | 'error'
  cards: QrCard[]
  settings: Settings
  /** Kad di hadapan dek. Tidak disimpan: app sentiasa bermula dengan QR utama. */
  activeId: string | null
}

let state: State = { status: 'loading', cards: [], settings: defaultSettings, activeId: null }
const listeners = new Set<() => void>()

function set(next: Partial<State>) {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

export const getState = () => state

export const setActive = (activeId: string) => {
  if (state.activeId !== activeId) set({ activeId })
}

export function useStore(): State {
  return useSyncExternalStore((l) => {
    listeners.add(l)
    return () => listeners.delete(l)
  }, getState)
}

export async function load() {
  try {
    const { cards, settings } = await db.loadAll()
    const clean = cards.map(withoutArt)
    set({ cards: clean, settings, status: 'ready' })
    const old = clean.filter((c, i) => c !== cards[i])
    if (old.length) await db.commit({ put: old, settings }).catch(console.error)
  } catch (e) {
    console.error(e)
    set({ status: 'error' })
  }
}

/** Kad utama di depan, selebihnya ikut susunan pengguna. */
export function displayOrder(cards: QrCard[], primaryId: string | null): QrCard[] {
  const primary = cards.find((c) => c.id === primaryId)
  return primary ? [primary, ...cards.filter((c) => c !== primary)] : cards
}

const dirty = (s: Settings): Settings => ({ ...s, dirtySince: s.dirtySince ?? Date.now() })

export async function requestPersistence(): Promise<boolean> {
  try {
    if (await navigator.storage?.persisted?.()) return true
    return (await navigator.storage?.persist?.()) ?? false
  } catch {
    return false
  }
}

export async function saveCard(card: QrCard, options: { primary?: boolean } = {}) {
  let settings = dirty(state.settings)
  if (options.primary === true) settings.primaryId = card.id
  else if (options.primary === false && settings.primaryId === card.id) {
    settings = { ...settings, primaryId: null, openPrimary: false }
  }
  await db.commit({ put: [card], settings })
  const exists = state.cards.some((c) => c.id === card.id)
  set({
    cards: exists ? state.cards.map((c) => (c.id === card.id ? card : c)) : [...state.cards, card],
    settings,
    activeId: card.id,
  })
  void requestPersistence()
}

export async function deleteCard(id: string) {
  const settings = dirty(state.settings)
  if (settings.primaryId === id) Object.assign(settings, { primaryId: null, openPrimary: false })
  await db.commit({ remove: [id], settings })
  set({ cards: state.cards.filter((c) => c.id !== id), settings })
}

export async function reorder(ids: string[]) {
  const byId = new Map(state.cards.map((c) => [c.id, c]))
  const cards = ids.flatMap((id, order) => {
    const c = byId.get(id)
    return c ? [{ ...c, order }] : []
  })
  if (cards.length !== state.cards.length) return
  const settings = dirty(state.settings)
  const before = state.cards
  set({ cards, settings })
  try {
    await db.commit({ put: cards, settings })
  } catch (e) {
    set({ cards: before })
    throw e
  }
}

export async function updateSettings(patch: Partial<Settings>) {
  const settings = { ...state.settings, ...patch }
  set({ settings })
  await db.saveSettings(settings)
}

/** Pulangkan true jika kad kini QR utama. */
export async function togglePrimary(id: string): Promise<boolean> {
  const on = state.settings.primaryId !== id
  // Kekalkan kad yang sama di hadapan walaupun susunan berubah.
  setActive(id)
  await updateSettings(on ? { primaryId: id } : { primaryId: null, openPrimary: false })
  return on
}

export const markBackedUp = () =>
  updateSettings({ lastBackupAt: Date.now(), dirtySince: null, snoozedUntil: null })

/** Gabung: kad yang sama dikemas kini hanya jika versi dalam backup lebih baharu. */
export function mergeCards(current: QrCard[], incoming: QrCard[]): QrCard[] {
  const merged = new Map(current.map((c) => [c.id, c]))
  for (const c of incoming) {
    const mine = merged.get(c.id)
    if (!mine) merged.set(c.id, c)
    else if (c.updatedAt > mine.updatedAt) merged.set(c.id, { ...c, order: mine.order })
  }
  return [...merged.values()].map((c, order) => ({ ...c, order }))
}

export async function restore(backup: Backup, mode: 'gabung' | 'ganti') {
  const replace = mode === 'ganti'
  const cards = replace ? backup.cards.map((c, order) => ({ ...c, order })) : mergeCards(state.cards, backup.cards)
  const has = (id: string | null) => id !== null && cards.some((c) => c.id === id)
  const mine = state.settings
  const primaryId = !replace && has(mine.primaryId) ? mine.primaryId : has(backup.primaryId) ? backup.primaryId : null
  const settings: Settings = {
    ...mine,
    primaryId,
    openPrimary: primaryId !== null && (replace ? backup.openPrimary : mine.openPrimary),
    // Selepas ganti semua, kandungan sama dengan fail backup.
    ...(replace ? { lastBackupAt: backup.exportedAt, dirtySince: null, snoozedUntil: null } : { dirtySince: Date.now() }),
  }
  await db.commit({ clear: replace, put: cards, settings })
  set({ cards, settings })
  void requestPersistence()
}
