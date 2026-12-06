// Aplica o tema salvo antes do primeiro desenho (evita piscar claro→escuro).
// Arquivo separado (não inline) por causa do CSP script-src 'self'.
try {
  var t = localStorage.getItem('cf.theme')
  if (t !== 'light' && t !== 'dark') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  document.documentElement.dataset.theme = t
} catch (e) {
  document.documentElement.dataset.theme = 'light'
}
