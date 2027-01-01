// Jana ikon PNG daripada SVG. Jalankan hanya jika reka bentuk ikon berubah: node scripts/icons.mjs (perlu Playwright).
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const { chromium } = createRequire(import.meta.url)('playwright')

const art = (zoom) => `<g transform="translate(32 32) scale(${zoom}) translate(-32 -33)">
<rect x="14" y="10" width="36" height="20" rx="5" fill="#ffc83d"/><rect x="11" y="17" width="42" height="20" rx="5" fill="#12a594"/>
<rect x="8" y="24" width="48" height="32" rx="6" fill="#fff"/>
<path fill="#7b1e4e" fill-rule="evenodd" d="M22 29h20a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H22a2 2 0 0 1-2-2V31a2 2 0 0 1 2-2Zm2 4v14h16V33H24Z"/>
<rect x="28" y="36.5" width="8" height="7" rx="1" fill="#7b1e4e"/></g>`
const icons = [
  ['icon-192.png', 192, 14, 1],
  ['icon-512.png', 512, 14, 1],
  ['icon-maskable-512.png', 512, 0, 0.78],
  ['apple-touch-icon.png', 180, 0, 0.92],
]
const browser = await chromium.launch()
for (const [name, size, radius, zoom] of icons) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(`<style>body{margin:0}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64"><rect width="64" height="64" rx="${radius}" fill="#7b1e4e"/>${art(zoom)}</svg>`)
  await page.screenshot({ path: fileURLToPath(new URL(`../public/${name}`, import.meta.url)), omitBackground: radius > 0 })
}
await browser.close()
