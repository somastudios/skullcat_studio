/* La página y el panel, juntos. Los dos corren el negocio de ejemplo en este navegador, así que lo que se pide de un lado
   cae del otro de verdad: aquí no se actúa nada, solo se ve pasar la luz por el cable. */
import './presenta.css'
import { LLAVE_EJEMPLO as LLAVE } from '../comun/config.js'

const $ = (s) => document.querySelector(s)
const raiz = document.body.dataset.raiz
const IND = import.meta.env.VITE_INDICE || ''
const gente = $('#lado-gente iframe')
const estudio = $('#lado-estudio iframe')
// aquí la apertura corre siempre, aunque ya la hayas visto: esta hoja es para enseñar
const abre = () => (gente.src = `${raiz}${IND}?ejemplo${matchMedia('(prefers-reduced-motion: reduce)').matches ? '' : '&intro'}`)

// ── Las dos pantallas a su tamaño de verdad, encogidas para que quepan ──
const JUNTOS = matchMedia('(min-width: 1060px)')
// en un celular el panel se abre hasta que lo pides: los dos a la vez le quitan memoria a la página, que es la que se está enseñando
const abreEstudio = () => {
  if (!estudio.src) estudio.src = `${raiz}panel/${IND}?ejemplo#/hoy`
}
if (JUNTOS.matches) abreEstudio()
function acomoda() {
  const caja = $('.pantalla')
  const c = $('.celular')
  if (!JUNTOS.matches || 'grande' in document.body.dataset) {
    for (const f of JUNTOS.matches ? [gente] : [gente, estudio]) f.style.cssText = ''
    return
  }
  for (const [d, f, w] of [[c, gente, 390], [caja, estudio, Math.max(1120, caja.clientWidth)]]) {
    const k = d.clientWidth / w
    f.style.cssText = `width:${w}px;height:${d.clientHeight / k}px;transform:scale(${k})`
  }
  // el cable va de la base de la lámpara al panel
  const s = $('#cable')
  const m = $('main').getBoundingClientRect()
  const a = c.getBoundingClientRect()
  const b = caja.getBoundingClientRect()
  const [x0, y0, x1, y1] = [a.right - m.left - 8, a.top - m.top + a.height * 0.7, b.left - m.left + 8, b.top - m.top + b.height * 0.52]
  s.setAttribute('viewBox', `0 0 ${m.width} ${m.height}`)
  const d = `M${x0} ${y0}C${x0 + 70} ${y0 + 60} ${x1 - 90} ${y1 + 110} ${x1} ${y1}`
  for (const p of s.children) p.setAttribute('d', d)
  const n = s.lastElementChild.getTotalLength()
  s.style.setProperty('--n', n)
}
addEventListener('resize', acomoda)
JUNTOS.addEventListener('change', () => {
  if (JUNTOS.matches) abreEstudio()
  acomoda()
})
document.fonts.ready.then(acomoda)
acomoda()
abre()
// mientras corre la apertura, la lengüeta del panel se esconde
document.body.dataset.corre = ''
const mira = setInterval(() => {
  let sigue = performance.now() < 40000
  try {
    const d = gente.contentDocument
    if (d?.readyState === 'complete' && !d.documentElement.classList.contains('intro')) sigue = false
  } catch {
    sigue = performance.now() < 19000 // si no la deja ver, se cuenta el tiempo
  }
  if (sigue) return
  clearInterval(mira)
  delete document.body.dataset.corre
}, 400)

// ── En grande: la página sola, a todo lo ancho, como se ve en una computadora ──
$('#grande').onclick = (e) => {
  const si = document.body.toggleAttribute('data-grande')
  e.currentTarget.textContent = si ? 'Regresar' : 'Verla en grande'
  acomoda()
  if (si) abre() // empieza otra vez, con la apertura horizontal
}

// ── Lo que cae ──
const lee = () => {
  try {
    return JSON.parse(localStorage.getItem(LLAVE))?.pedidos || []
  } catch {
    return []
  }
}
let vistos = null
function revisa() {
  const P = lee()
  if (!P.length) return
  const pagados = P.filter((p) => p.origen === 'pagina' && !p.ejemplo && (p.estado !== 'nuevo' || p.forma === 'efectivo' || p.pagos.length))
  if (!vistos) return void (vistos = new Set(pagados.map((p) => p.id)))
  const n = pagados.find((p) => !vistos.has(p.id))
  if (!n) return
  vistos.add(n.id)
  cae(n)
}
function cae(p) {
  const t = p.partidas[0]
  const n = t.nombre
  $('#cayo').textContent = n === 'Sin nombre' ? '¡cayó una lámpara nueva!' : `¡cayó ${/^(la|el|los|las|mi|una?) /i.test(n) ? n[0].toLowerCase() + n.slice(1) : 'la ' + n}!`
  for (const e of [$('#cable'), $('.pantalla'), $('#cayo'), $('nav [data-lado=estudio]')]) {
    e.classList.remove('va')
    void e.getBoundingClientRect()
    e.classList.add('va')
  }
  navigator.vibrate?.([60, 50, 60])
}
if (typeof BroadcastChannel !== 'undefined') new BroadcastChannel(LLAVE).onmessage = () => setTimeout(revisa, 60)
addEventListener('storage', revisa)
setInterval(revisa, 1500)

// ── En el celular se ve un lado a la vez ──
/** El lado que no se ve deja de pintar: con los dos trabajando, a un celular se le acababa la memoria y cerraba la aplicación. */
function descansan() {
  const solo = !JUNTOS.matches && !('grande' in document.body.dataset)
  for (const [f, lado] of [[gente, 'gente'], [estudio, 'estudio']]) {
    try {
      f.contentWindow?.descansa?.(solo && document.body.dataset.lado !== lado)
    } catch {} // si no lo deja tocar, sigue como estaba
  }
}
document.body.dataset.lado = 'gente'
document.querySelectorAll('[data-lado]').forEach((b) => b.tagName === 'BUTTON' && (b.onclick = () => {
  document.body.dataset.lado = b.dataset.lado
  descansan()
  document.querySelectorAll('nav button').forEach((x) => x.setAttribute('aria-pressed', x === b))
  if (b.dataset.lado === 'estudio') {
    abreEstudio()
    b.classList.remove('va')
  }
}))
$('#otra-vez').onclick = () => {
  for (const k of Object.keys(localStorage)) if (k.startsWith('skullcat-') || k.startsWith('sk-')) localStorage.removeItem(k)
  vistos = null
  gente.contentWindow.location.reload()
  if (estudio.src) estudio.contentWindow.location.reload()
}
window.listo = true
