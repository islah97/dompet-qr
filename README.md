# DompetQR

Simpan, papar dan kongsi kod QR untuk terima bayaran. Web app (PWA) yang boleh dipasang pada iPhone dan Android serta berfungsi tanpa internet.

**Buka app:** https://islah97.github.io/dompet-qr/

## Ciri

- Tambah gambar QR yang disimpan dari app bank. Gambar dipaparkan seperti asal dan disemak sama ada boleh dibaca. Screenshot seluruh skrin dipotong ke poster QR, dan gambar senget diluruskan.
- Dek QR di skrin utama: kad hadapan terus boleh diimbas, leret atau sentuh logo untuk bertukar bank.
- Paparan penuh berlatar putih untuk diimbas, dengan skrin yang kekal hidup jika telefon menyokongnya.
- Kongsi kad QR dan mesej (jumlah serta rujukan jika perlu) ke WhatsApp dan app lain.
- QR utama, carian, tapisan Peribadi/Bisnes, susun semula, mod gelap.
- Backup dan pulih dalam satu fail, dengan peringatan berkala.

## Pasang

Pasang **dahulu**, baru tambah QR. Simpanan dalam pelayar dan dalam app boleh berasingan, terutama pada iPhone.

- **iPhone:** buka dalam Safari > Share > Add to Home Screen.
- **Android:** buka dalam Chrome > butang Install dalam app, atau menu tiga titik > Add to Home screen.

## Privasi

Tiada pelayan, akaun atau analitik. QR disimpan dalam IndexedDB pada telefon anda sahaja, dan Content Security Policy menyekat sambungan ke laman lain. Fail backup tidak disulitkan, jadi simpan di tempat peribadi. Jangan commit QR atau fail backup sebenar ke repo ini.

DompetQR tidak berkaitan dengan mana-mana bank atau e-wallet. Logo dalam `src/assets/logo` digunakan hanya untuk mengenal pasti bank, dan kekal tanda dagangan pemilik masing-masing. Fail logo diambil dari [SnorSnor9998/Payment-Icon](https://github.com/SnorSnor9998/Payment-Icon).

## Pembangunan

```bash
npm install
npm run dev      # http://localhost:5173/dompet-qr/
npm test
npm run build
```

Setiap push ke `main` diuji, dibina dan dihantar ke GitHub Pages oleh `.github/workflows/deploy.yml`. Jika nama repo berubah, tukar `base` dalam `vite.config.ts`.
