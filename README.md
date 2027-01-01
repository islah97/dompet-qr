# DompetQR

Simpan, papar dan kongsi kod QR untuk terima bayaran. Web app (PWA) yang boleh dipasang pada iPhone dan Android serta berfungsi tanpa internet.

**Buka app:** https://islah97.github.io/dompet-qr/

## Ciri

- Tambah QR dari galeri. Kod dicari, diluruskan dan dipotong secara automatik, kemudian disemak sama ada boleh dibaca.
- Dek QR di skrin utama: kad hadapan terus boleh diimbas, leret atau pilih kad mini untuk bertukar bank.
- Paparan penuh berlatar putih untuk diimbas, dengan skrin yang kekal hidup jika telefon menyokongnya.
- Kongsi kad QR dan mesej (jumlah serta rujukan jika perlu) ke WhatsApp dan app lain.
- Gambar kad sendiri (contohnya screenshot kad dari app bank) sebagai muka kad, dipotong ikut nisbah kad sebenar. Gambar kekal dalam peranti dan backup, dan tidak ikut dalam kad kongsi.
- QR utama, carian, tapisan Peribadi/Bisnes, susun semula, mod gelap.
- Backup dan pulih dalam satu fail, dengan peringatan berkala.

## Pasang

Pasang **dahulu**, baru tambah QR. Simpanan dalam pelayar dan dalam app boleh berasingan, terutama pada iPhone.

- **iPhone:** buka dalam Safari > Share > Add to Home Screen.
- **Android:** buka dalam Chrome > butang Install dalam app, atau menu tiga titik > Add to Home screen.

## Privasi

Tiada pelayan, akaun atau analitik. QR disimpan dalam IndexedDB pada telefon anda sahaja, dan Content Security Policy menyekat sambungan ke laman lain. Fail backup tidak disulitkan, jadi simpan di tempat peribadi. Jangan commit QR atau fail backup sebenar ke repo ini.

DompetQR tidak berkaitan dengan mana-mana bank atau e-wallet.

## Pembangunan

```bash
npm install
npm run dev      # http://localhost:5173/dompet-qr/
npm test
npm run build
```

Setiap push ke `main` diuji, dibina dan dihantar ke GitHub Pages oleh `.github/workflows/deploy.yml`. Jika nama repo berubah, tukar `base` dalam `vite.config.ts`.
