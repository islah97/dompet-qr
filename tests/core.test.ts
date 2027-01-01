import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { backupDue, parseBackup, serialize } from '../src/lib/backup'
import { banks, colorFor, initialsOf } from '../src/lib/banks'
import { offsetOf } from '../src/components/Deck'
import { adjust } from '../src/components/Cropper'
import { cardRatio, findCard, frameRect } from '../src/lib/art'
import { straighten, turnRect } from '../src/lib/image'
import { buildMessage, formatAmount } from '../src/lib/message'
import { parse } from '../src/lib/router'
import { deleteCard, displayOrder, getState, load, mergeCards, reorder, restore, saveCard, updateSettings } from '../src/lib/store'
import { defaultSettings, type QrCard } from '../src/lib/types'
import { luminance, textOn } from '../src/lib/weave'

const day = 86_400_000
const bytes = (...b: number[]) => new Uint8Array(b).buffer
const card = (id: string, extra: Partial<QrCard> = {}): QrCard => ({
  id, bank: 'Maybank', color: '#FFC83D', owner: 'Contoh Satu', label: 'peribadi', image: bytes(1, 2, 255, 0),
  imageType: 'image/png', readable: true, order: 0, createdAt: 1, updatedAt: 1, ...extra,
})

describe('mesej', () => {
  it('format jumlah', () => {
    expect(formatAmount('25')).toBe('RM25.00')
    expect(formatAmount('RM 1,250.5')).toBe('RM1,250.50')
    for (const bad of ['', '0', 'abc', '-5', '1.234']) expect(formatAmount(bad)).toBe('')
  })
  it('masukkan jumlah dan rujukan hanya jika diisi', () => {
    const plain = buildMessage({ owner: 'Ali', bank: 'BSN' })
    expect(plain).toContain('Ali')
    expect(plain).not.toContain('Jumlah')
    expect(plain).not.toContain('Rujukan')
    const full = buildMessage({ owner: 'Ali', bank: 'BSN', amount: '9.9', reference: ' INV 7 ' })
    expect(full).toContain('Jumlah: RM9.90')
    expect(full).toContain('Rujukan: INV 7\n')
  })
})

describe('bank dan warna', () => {
  it('huruf awal dan warna tetap', () => {
    expect(initialsOf("touch 'n go ewallet")).toBe('TNG')
    expect(initialsOf('Koperasi Kampung Baru')).toBe('KKB')
    expect(initialsOf('Kiple')).toBe('KI')
    expect(colorFor('Kiple')).toBe(colorFor('kiple '))
  })
  it('teks pada setiap kad ada kontras mencukupi (4:1)', () => {
    for (const b of banks) {
      const [hi, lo] = [luminance(b.color), luminance(textOn(b.color))].sort((a, z) => z - a)
      expect((hi + 0.05) / (lo + 0.05), b.name).toBeGreaterThanOrEqual(4)
    }
  })
})

describe('backup', () => {
  it('pergi balik tanpa kehilangan data', () => {
    const big = new Uint8Array(200_000).map((_, i) => i % 256).buffer
    const cards = [card('a', { image: big }), card('b', { owner: 'Éja 店', label: 'bisnes', order: 1, readable: false })]
    const out = parseBackup(serialize(cards, { ...defaultSettings, primaryId: 'b', openPrimary: true }, 99))
    expect(out).toEqual({ cards, primaryId: 'b', openPrimary: true, exportedAt: 99 })
  })
  it('gambar kad pergi balik; backup lama tanpa gambar masih diterima', () => {
    const withArt = card('a', { art: bytes(9, 8, 7), artType: 'image/jpeg' })
    const [a, b] = parseBackup(serialize([withArt, card('b', { order: 1 })], defaultSettings)).cards
    expect(a).toEqual(withArt)
    expect('art' in b).toBe(false)
    const raw = JSON.parse(serialize([withArt], defaultSettings))
    raw.cards[0].artType = 'text/html'
    expect(() => parseBackup(JSON.stringify(raw))).toThrow()
  })
  it('tolak fail yang salah atau rosak', () => {
    const good = JSON.parse(serialize([card('a')], defaultSettings))
    const broken = (patch: object) => JSON.stringify({ ...good, cards: [{ ...good.cards[0], ...patch }] })
    for (const text of [
      'bukan json', '{}', '[]', 'null', JSON.stringify({ ...good, version: 2 }),
      broken({ image: '%%%' }), broken({ imageType: 'image/svg+xml' }), broken({ color: 'red;' }), broken({ id: 5 }),
      JSON.stringify({ ...good, cards: [good.cards[0], good.cards[0]] }),
    ]) expect(() => parseBackup(text), text.slice(0, 40)).toThrow()
  })
  it('peringatan hanya bila ada perubahan dan sudah tiba masa', () => {
    const now = 100 * day
    const s = { ...defaultSettings, dirtySince: now - 2 * day }
    expect(backupDue(s, 1, now)).toBe(true)
    expect(backupDue(s, 0, now)).toBe(false)
    expect(backupDue({ ...s, dirtySince: now }, 1, now)).toBe(false)
    expect(backupDue({ ...s, backupEveryDays: 0 }, 1, now)).toBe(false)
    expect(backupDue({ ...s, snoozedUntil: now + 1 }, 1, now)).toBe(false)
    expect(backupDue({ ...s, lastBackupAt: now - 29 * day }, 1, now)).toBe(false)
    expect(backupDue({ ...s, lastBackupAt: now - 30 * day }, 1, now)).toBe(true)
    expect(backupDue({ ...s, lastBackupAt: now - 90 * day, dirtySince: null }, 1, now)).toBe(false)
  })
})

describe('simpanan', () => {
  beforeEach(async () => {
    await load()
    await restore({ cards: [], primaryId: null, openPrimary: false, exportedAt: 0 }, 'ganti')
  })
  it('simpan, edit, susun, padam dan kekal selepas dimuat semula', async () => {
    await saveCard(card('a'), { primary: true })
    await saveCard(card('b', { order: 1 }))
    await saveCard(card('c', { order: 2 }))
    await updateSettings({ openPrimary: true })
    await saveCard(card('b', { order: 1, owner: 'Baharu' }))
    await reorder(['c', 'a', 'b'])
    await load()
    expect(getState().cards.map((c) => c.id)).toEqual(['c', 'a', 'b'])
    expect(getState().cards[2].owner).toBe('Baharu')
    expect(new Uint8Array(getState().cards[0].image)).toEqual(new Uint8Array([1, 2, 255, 0]))
    expect(displayOrder(getState().cards, 'a').map((c) => c.id)).toEqual(['a', 'c', 'b'])
    await deleteCard('a')
    await load()
    expect(getState().cards.map((c) => c.id)).toEqual(['c', 'b'])
    expect(getState().settings).toMatchObject({ primaryId: null, openPrimary: false })
  })
  it('gabung simpan versi terbaru, ganti buang yang lama', async () => {
    await saveCard(card('a', { owner: 'Lama', updatedAt: 1 }))
    await saveCard(card('x', { order: 1, owner: 'Saya', updatedAt: 9 }))
    const backup = {
      cards: [card('a', { owner: 'Baru', updatedAt: 5 }), card('x', { owner: 'Basi', updatedAt: 2 }), card('n')],
      primaryId: 'n', openPrimary: true, exportedAt: 7,
    }
    await restore(backup, 'gabung')
    await load()
    expect(getState().cards.map((c) => [c.id, c.owner])).toEqual([['a', 'Baru'], ['x', 'Saya'], ['n', 'Contoh Satu']])
    await restore({ ...backup, cards: [card('n')] }, 'ganti')
    await load()
    expect(getState().cards.map((c) => c.id)).toEqual(['n'])
    expect(getState().settings).toMatchObject({ primaryId: 'n', openPrimary: true, lastBackupAt: 7, dirtySince: null })
  })
  it('gabung tidak mengubah senarai asal', () => {
    const mine = [card('a')]
    mergeCards(mine, [card('b')])
    expect(mine).toHaveLength(1)
  })
})

describe('gambar kad', () => {
  const page = (rects: [number, number, number, number][]) => {
    const data = new Uint8ClampedArray(200 * 400 * 4).fill(255)
    for (const [x, y, w, h] of rects)
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) data.set([20, 60, 140, 255], (j * 200 + i) * 4)
    return data
  }
  it('jumpa kad dalam screenshot dan abaikan bentuk lain', () => {
    const found = findCard(page([[0, 0, 200, 20], [20, 100, 158, 100], [20, 250, 60, 20]]), 200, 400)
    expect(found).toEqual({ x: 0.1, y: 0.25, w: 0.79, h: 0.25 })
  })
  it('gambar kad penuh tidak dizum ke corak di dalamnya', () => {
    const image = (back: number[], shapes: [number, number, number, number][]) => {
      const data = new Uint8ClampedArray(317 * 200 * 4)
      for (let i = 0; i < 317 * 200; i++) data.set([...back, 255], i * 4)
      for (const [x, y, w, h] of shapes)
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) data.set([230, 200, 90, 255], (j * 317 + i) * 4)
      return data
    }
    const panel: [number, number, number, number] = [140, 70, 140, 88]
    // Kad berwarna, dan kad hitam dengan tulisan serta cip di luar panel.
    expect(findCard(image([18, 58, 122], [panel]), 317, 200)).toBeNull()
    expect(findCard(image([10, 10, 10], [panel, [20, 20, 110, 25], [20, 80, 45, 35]]), 317, 200)).toBeNull()
    // Kad di atas latar putih dengan jidar besar masih dikesan.
    expect(findCard(image([255, 255, 255], [panel]), 317, 200)).not.toBeNull()
  })
  it('tidak meneka jika tiada bentuk kad', () => {
    expect(findCard(page([[10, 10, 80, 200]]), 200, 400)).toBeNull()
    expect(findCard(page([]), 200, 400)).toBeNull()
  })
  it('bingkai potongan kekal dalam gambar dengan nisbah kad', () => {
    const r = frameRect({ zoom: 2, cx: -50, cy: 9999 }, 1000, 2000)
    expect(r.w / r.h).toBeCloseTo(cardRatio)
    expect(r).toMatchObject({ x: 0, w: 500 })
    expect(r.y + r.h).toBeCloseTo(2000)
    expect(frameRect({ zoom: 0.1, cx: 0, cy: 0 }, 1000, 2000).w).toBe(1000)
  })
})

describe('potong dan laluan', () => {
  it('kotak potong kekal dalam gambar', () => {
    const r = { x: 0.2, y: 0.2, w: 0.5, h: 0.5 }
    expect(adjust(r, 'move', 5, -5)).toEqual({ x: 0.5, y: 0, w: 0.5, h: 0.5 })
    expect(adjust(r, 'se', 5, 5).w).toBeCloseTo(0.8)
    expect(adjust(r, 'nw', 5, 5).w).toBeCloseTo(0.08)
  })
  it('empat putaran kembali ke asal', () => {
    const r = { x: 0.1, y: 0.2, w: 0.3, h: 0.4 }
    const out = turnRect(turnRect(turnRect(turnRect(r))))
    for (const k of ['x', 'y', 'w', 'h'] as const) expect(out[k]).toBeCloseTo(r[k])
  })
  it('luruskan kod senget', () => {
    expect(straighten(97)).toEqual({ turns: 3, tilt: -7 })
    expect(straighten(-5.2)).toEqual({ turns: 0, tilt: 5 })
    expect(straighten(180)).toEqual({ turns: 2, tilt: 0 })
    expect(straighten(0.6)).toEqual({ turns: 0, tilt: 0 })
  })
  it('dek berpusing ke dua-dua arah', () => {
    expect([0, 1, 2, 3, 4].map((i) => offsetOf(i, 0, 5))).toEqual([0, 1, 2, -2, -1])
    expect([0, 1, 2].map((i) => offsetOf(i, 2, 3))).toEqual([1, -1, 0])
    expect(offsetOf(0, 0, 1)).toBe(0)
  })
  it('laluan', () => {
    expect(parse('#/qr/abc/kongsi')).toEqual({ name: 'qr', id: 'abc', over: 'kongsi' })
    expect(parse('#/edit/abc')).toEqual({ name: 'edit', id: 'abc' })
    expect(parse('#/entah')).toEqual({ name: 'home' })
  })
})
