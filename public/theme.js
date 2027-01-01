// Dijalankan sebelum app dimuatkan supaya skrin tidak berkelip dalam mod gelap.
;(function () {
  var choice = null
  try {
    choice = localStorage.getItem('dompetqr-tema')
  } catch (e) {}
  var dark = choice === 'gelap' || (choice !== 'terang' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.theme = dark ? 'gelap' : 'terang'
  var meta = document.querySelector('meta[name=theme-color]')
  if (meta) meta.content = dark ? '#1b1219' : '#f2eef3'
})()
