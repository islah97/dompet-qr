import { Download, EllipsisVertical, Share, SquarePlus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button, Notice, Screen, Segmented } from '../components/ui'
import { isAndroid, isInAppBrowser, isStandalone, useInstallPrompt } from '../lib/platform'
import { back } from '../lib/router'

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex gap-4">
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-accent font-bold text-on-accent">{n}</span>
      <div className="pt-1.5 leading-snug">{children}</div>
    </li>
  )
}

const Key = ({ icon, children }: { icon?: ReactNode; children: ReactNode }) => (
  <strong className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-surface px-2 py-0.5 align-middle">{icon}{children}</strong>
)

export function Install() {
  const [os, setOs] = useState<'iphone' | 'android'>(isAndroid ? 'android' : 'iphone')
  const install = useInstallPrompt()
  const [done, setDone] = useState(false)
  const installed = isStandalone()
  return (
    <Screen title="Pasang DompetQR" onClose={back}>
      <div className="grid gap-5">
        {installed ? (
          <Notice tone="ok"><strong>Anda sedang guna app yang dipasang.</strong> QR yang ditambah di sini kekal dalam app ini.</Notice>
        ) : (
          <Notice>
            <strong>Pasang dahulu, baru tambah QR.</strong> Simpanan dalam pelayar dan dalam app boleh berasingan, terutama pada iPhone. Jika sudah ada QR dalam pelayar, buat backup di Tetapan, kemudian pulihkan dalam app.
          </Notice>
        )}
        <Segmented label="Jenis telefon" value={os} onChange={setOs} options={[{ value: 'iphone', text: 'iPhone' }, { value: 'android', text: 'Android' }]} />

        {os === 'iphone' ? (
          <>
            <ol className="grid gap-5">
              <Step n={1}>Buka laman ini dalam <Key>Safari</Key>{isInAppBrowser && ' Anda sedang guna pelayar dalam app lain, jadi salin pautan dan buka di Safari.'}</Step>
              <Step n={2}>Tekan butang <Key icon={<Share size={16} />}>Share</Key> di bar bawah. Jika tiada, tekan butang tiga titik dahulu.</Step>
              <Step n={3}>Tatal dan pilih <Key icon={<SquarePlus size={16} />}>Add to Home Screen</Key></Step>
              <Step n={4}>Pastikan <Key>Open as Web App</Key> dihidupkan jika pilihan itu ada, kemudian tekan <Key>Add</Key></Step>
              <Step n={5}>Tutup Safari. Buka DompetQR dari skrin utama, baru tambah QR.</Step>
            </ol>
          </>
        ) : (
          <>
            {install && (
              <Button tone="accent" onClick={async () => setDone(await install())} className="text-lg"><Download size={20} /> Install DompetQR</Button>
            )}
            {done && <Notice tone="ok">DompetQR sedang dipasang. Buka dari skrin utama selepas siap.</Notice>}
            {!install && !done && !installed && isAndroid && (
              <p className="text-muted">{isInAppBrowser ? 'Anda sedang guna pelayar dalam app lain. Salin pautan dan buka dalam Chrome.' : 'Butang Install muncul di sini apabila pelayar sudah bersedia. Anda juga boleh pasang melalui menu:'}</p>
            )}
            <ol className="grid gap-5">
              <Step n={1}>Buka laman ini dalam <Key>Chrome</Key></Step>
              <Step n={2}>Tekan menu <Key icon={<EllipsisVertical size={16} />}>tiga titik</Key> di penjuru atas.</Step>
              <Step n={3}>Pilih <Key>Add to Home screen</Key>, kemudian <Key>Install</Key></Step>
              <Step n={4}>Buka DompetQR dari skrin utama, baru tambah QR.</Step>
            </ol>
          </>
        )}
      </div>
    </Screen>
  )
}
