import { Download, FolderInput, Share2, Smartphone } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Button, Confirm, inputClass, Screen, Segmented, Sheet, toast, Toggle } from '../components/ui'
import { backupFile, BackupError, parseBackup, type Backup } from '../lib/backup'
import { canShareFile, download, isStandalone } from '../lib/platform'
import { back, go } from '../lib/router'
import { markBackedUp, requestPersistence, restore, updateSettings, useStore } from '../lib/store'

const date = new Intl.DateTimeFormat('ms-MY', { day: 'numeric', month: 'long', year: 'numeric' })

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-4 rounded-3xl bg-surface p-5">
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  )
}

export function Settings() {
  const { cards, settings } = useStore()
  const primary = cards.find((c) => c.id === settings.primaryId)
  const input = useRef<HTMLInputElement>(null)
  const [incoming, setIncoming] = useState<Backup | null>(null)
  const [error, setError] = useState('')
  const [replacing, setReplacing] = useState(false)
  const [persisted, setPersisted] = useState<boolean | null>(null)

  useEffect(() => {
    void requestPersistence().then(setPersisted)
  }, [])

  // Disediakan awal supaya Kongsi boleh dipanggil terus semasa sentuhan (syarat iOS).
  const file = useMemo(
    () => (cards.length ? backupFile(cards, settings) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cards, settings.primaryId, settings.openPrimary],
  )
  const shareable = !!file && canShareFile(file)

  const change = (patch: Parameters<typeof updateSettings>[0]) =>
    updateSettings(patch).catch(() => toast('Tetapan gagal disimpan. Cuba lagi.'))

  const shareBackup = () => {
    if (!file) return
    navigator.share({ files: [file] }).then(
      () => {
        void markBackedUp()
        toast('Backup siap. Pastikan fail itu ada di tempat yang anda pilih.')
      },
      (e: DOMException) => {
        if (e.name !== 'AbortError') toast('Kongsi tidak berjaya. Cuba muat turun fail.')
      },
    )
  }
  const downloadBackup = () => {
    if (!file) return
    download(file)
    void markBackedUp()
    toast('Fail backup dimuat turun.')
  }

  const read = async (f: File) => {
    setError('')
    try {
      const backup = parseBackup(await f.text())
      if (backup.cards.length === 0) throw new BackupError('Fail backup ini kosong.')
      setIncoming(backup)
    } catch (e) {
      setError(e instanceof BackupError ? e.message : 'Fail ini tidak dapat dibuka. Cuba pilih semula.')
    }
  }
  const apply = async (mode: 'gabung' | 'ganti') => {
    if (!incoming) return
    try {
      await restore(incoming, mode)
      toast(`${incoming.cards.length} QR dipulihkan.`)
      setIncoming(null)
      setReplacing(false)
    } catch {
      toast('Backup gagal dipulihkan. Dompet anda tidak berubah. Kosongkan ruang telefon dan cuba lagi.')
    }
  }

  return (
    <Screen title="Tetapan" onClose={back}>
      <div className="grid grid-cols-1 gap-4">
        <Section title="Backup">
          <p className="text-[0.95rem] text-muted">
            {settings.lastBackupAt ? `Backup terakhir pada ${date.format(settings.lastBackupAt)}.` : 'Belum pernah backup.'}
            {settings.lastBackupAt && settings.dirtySince ? ' Ada perubahan selepas itu.' : ''}{' '}
            Semua QR masuk ke dalam satu fail. Fail ini tidak dikunci, jadi simpan di tempat peribadi.
          </p>
          <div className="grid gap-3">
            {shareable && (
              <Button tone="accent" onClick={shareBackup}><Share2 size={18} /> Simpan atau hantar backup</Button>
            )}
            <Button tone={shareable ? 'plain' : 'accent'} disabled={!file} onClick={downloadBackup}><Download size={18} /> Muat turun fail backup</Button>
            <Button onClick={() => input.current?.click()}><FolderInput size={18} /> Pulihkan dari fail</Button>
            <input
              ref={input}
              type="file"
              accept=".json,application/json"
              hidden
              data-testid="fail-backup"
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f) void read(f)
              }}
            />
            {error && <p role="alert" className="font-medium text-danger">{error}</p>}
          </div>
          <label className="grid grid-cols-[1fr_auto] items-center gap-3 font-semibold">
            Ingatkan saya
            <select value={settings.backupEveryDays} onChange={(e) => void change({ backupEveryDays: Number(e.target.value), snoozedUntil: null })} className={`${inputClass} w-auto font-medium`}>
              <option value={7}>Setiap minggu</option>
              <option value={30}>Setiap bulan</option>
              <option value={90}>Setiap 3 bulan</option>
              <option value={0}>Jangan ingatkan</option>
            </select>
          </label>
        </Section>

        <Section title="Bila app dibuka">
          <Toggle
            checked={settings.openPrimary}
            disabled={!primary}
            onChange={(openPrimary) => void change({ openPrimary })}
            title="Terus papar QR utama"
            hint={primary ? `Sekarang: ${primary.bank}, ${primary.owner}` : 'Tekan bintang pada satu QR untuk jadikannya QR utama.'}
          />
        </Section>

        <Section title="Paparan">
          <Segmented
            label="Tema"
            value={settings.theme}
            onChange={(theme) => void change({ theme })}
            options={[{ value: 'sistem', text: 'Ikut telefon' }, { value: 'terang', text: 'Terang' }, { value: 'gelap', text: 'Gelap' }]}
          />
        </Section>

        <Section title="App dan simpanan">
          <p className="text-[0.95rem] text-muted">
            {persisted
              ? 'Simpanan dilindungi: pelayar tidak akan memadam QR anda secara automatik.'
              : 'Pelayar belum menjamin simpanan kekal. Pasang app dan buat backup supaya QR anda selamat.'}
          </p>
          <Button onClick={() => go('pasang')}><Smartphone size={18} /> {isStandalone() ? 'Panduan pasang' : 'Pasang ke skrin utama'}</Button>
          <p className="text-sm text-muted">
            QR anda hanya disimpan dalam telefon ini. Tiada akaun, tiada pelayan, tiada penjejakan. DompetQR tidak berkaitan dengan mana-mana bank atau e-wallet.
          </p>
        </Section>
      </div>

      <Sheet open={!!incoming && !replacing} title="Pulihkan backup" onClose={() => setIncoming(null)}>
        {incoming && (
          <>
            <p className="text-muted">Fail ini ada {incoming.cards.length} QR, dibuat pada {date.format(incoming.exportedAt)}.</p>
            <div className="mt-5 grid gap-3">
              {cards.length ? (
                <>
                  <Button tone="accent" onClick={() => void apply('gabung')}>Gabung dengan QR sedia ada</Button>
                  <Button tone="danger" onClick={() => setReplacing(true)}>Ganti semua QR</Button>
                </>
              ) : (
                <Button tone="accent" onClick={() => void apply('ganti')}>Pulihkan {incoming.cards.length} QR</Button>
              )}
            </div>
          </>
        )}
      </Sheet>
      <Confirm
        open={replacing}
        title="Ganti semua QR?"
        body={`${cards.length} QR dalam dompet sekarang akan dipadam dan diganti dengan ${incoming?.cards.length ?? 0} QR dari backup.`}
        action="Ganti semua"
        onClose={() => setReplacing(false)}
        onConfirm={() => apply('ganti')}
      />
    </Screen>
  )
}
