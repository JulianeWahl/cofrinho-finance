// Aplica o tema salvo antes do primeiro desenho (evita piscar).
// Arquivo separado (não inline) por causa do CSP script-src 'self'.
// Só dois temas: claro e escuro (all black, o padrão).
try {
  var t = localStorage.getItem('cf.theme')
  document.documentElement.dataset.theme = t === 'light' ? 'light' : 'dark'
} catch {
  document.documentElement.dataset.theme = 'dark'
}
