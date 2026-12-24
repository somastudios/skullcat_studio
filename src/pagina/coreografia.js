/* La coreografía: el cuaderno está quieto en la mesa y bajar voltea sus hojas
   Cada parada es una hoja, o una lámpara nueva del estudio en la hoja del pueblo. El scroll dice en cuál vas y la hoja persigue al dedo.
   Si lo sueltas a medias, acaba de voltearse sola hacia donde ibas: nunca se queda nadie viendo una hoja parada. */
import { HOJAS } from '../cuaderno/index.js'
import { DIA, RAMPAS, rampaDe, tono } from '../cuaderno/tinte.js'
import { app, di, disenoDe, modeloDe, oye } from './app.js'
import { suena } from './sonido.js'
import { $, $$, ancha, calma, raiz, tope, vibra } from './util.js'

/** La hoja de cada lámpara. Las que suba el estudio después van en el pueblo, con la lámpara en vivo. */
const HOJA_DE = { 'mod-01': 1, 'mod-02': 2, 'mod-03': 3, 'mod-04': 4, 'mod-05': 5 }
export const PUEBLO = 6
let S = [] // las paradas: { id, hoja, y }
let P = 1 // cuánto se baja por hoja
let y0 = 0
let gato = { y: 0, alto: 0 }
let papel = 0 // dónde empieza la última hoja, la de las dudas
let marco = 0
let parado = 0
let conDedo = false
let destino = null // la parada a la que vas solo. Mientras llegas, nadie más mueve el cuaderno, salvo tu dedo
let anteriorY = 0
let rumbo = 1

export const enVivo = (id) => id === 'tuya' || (modeloDe(id) && !HOJA_DE[id])
export const hojaDe = (id) => S.find((x) => x.id === id)?.hoja
const esLampara = (id) => !!modeloDe(id)

/** La rampa de un color, también de los que agregue el estudio. */
export function rampa(id) {
  if (RAMPAS[id]) return id
  const c = app.tienda?.colores.find((x) => x.id === id)
  return c?.plastico ? rampaDe(c.plastico) : 'naranja'
}

/** Las pestañas, la etiqueta del precio y las letras agarran la luz de la lámpara que estás viendo. De día, la del sol. */
const DE_FIJO = { portada: 'naranja', caja: 'naranja' }
export function tine(id = app.aqui) {
  const c = rampa(DE_FIJO[id] || (id === 'tuya' ? (app.dibujada && app.mio.colores[0]) || 'blanco' : app.elegido[id]) || 'naranja')
  const r = app.deDia ? DIA : RAMPAS[c] || c
  ;[0.3, 0.46, 0.72, 0.9].forEach((t, i) => raiz.style.setProperty('--t' + (i + 1), tono(r, t)))
}

export function mideSecciones() {
  const libro = $('#libro')
  if (!libro || !app.modelos.length) return
  y0 = libro.getBoundingClientRect().top + scrollY
  P = $('.paso', libro).getBoundingClientRect().height || innerHeight // sin redondear: por ocho hojas, un medio pixel se nota
  const L = [{ id: 'portada', hoja: 0 }, ...app.modelos.map((m) => ({ id: m.id, hoja: HOJA_DE[m.id] ?? PUEBLO })), { id: 'tuya', hoja: PUEBLO }, { id: 'caja', hoja: 7 }]
  S = L.map((x, i) => ({ ...x, y: y0 + i * P }))
  libro.style.setProperty('--hojas', S.length - 1)
  const g = $('#gato').getBoundingClientRect()
  gato = { y: g.top + scrollY, alto: g.height }
  papel = $('#llega').getBoundingClientRect().top + scrollY
}

const lugar = (y = scrollY) => tope((y - y0) / P, 0, S.length - 1)
/** De en qué parada vas a en qué hoja va el cuaderno. */
function hojaEn(p) {
  const i = Math.min(S.length - 2, Math.floor(p))
  if (i < 0) return 0
  return S[i].hoja + (S[i + 1].hoja - S[i].hoja) * (p - i)
}

/** Ir a una parada. */
export function irA(id, { ya = calma } = {}) {
  if (id === 'taller') return app.abreTaller?.()
  if (!S.length) mideSecciones()
  const x = S.find((q) => q.id === id)
  if (!x) {
    const e = document.getElementById(id)
    if (!e) return
    destino = null
    const y = e.getBoundingClientRect().top + scrollY + (id === 'gato' ? Math.max(0, e.offsetHeight - innerHeight) * 0.94 : 0)
    return scrollTo({ top: y, behavior: ya ? 'instant' : 'smooth' })
  }
  destino = id
  clearTimeout(irA.t)
  irA.t = setTimeout(() => (destino = null), 1600)
  // muy lejos no se hojea todo: se llega de un brinco a la de junto y se voltea la última
  const lejos = Math.abs(x.y - scrollY) / P
  if (!ya && lejos > 2.2) {
    const junto = x.y - Math.sign(x.y - scrollY) * P
    scrollTo({ top: junto, behavior: 'instant' })
    app.cuaderno?.va(hojaEn(lugar(junto)), { ya: true })
  }
  scrollTo({ top: x.y, behavior: ya ? 'instant' : 'smooth' })
  if (ya) aplica({ ya: true })
}

/** Una parada nueva: cambian los textos y, si es de las que van en vivo, su lámpara. */
function entra(id, { ya = false } = {}) {
  const de = app.aqui
  if (id === de && !ya) return
  app.aqui = id
  const t = $('#libro')
  t.dataset.va = id === 'portada' || id === 'tuya' || id === 'caja' ? id : esLampara(id) ? 'lamparas' : 'fuera'
  for (const f of $$('.ficha', t)) f.classList.toggle('va', f.id === id)
  marca(id)
  tine(id)
  const m = modeloDe(id)
  if (id !== 'tuya' && de === 'tuya') app.cierraTaller?.()
  if (m || id === 'tuya') di('cerca', id)
  app.cuaderno?.pueblo(enVivo(id) && (id !== 'tuya' || app.dibujada))
  di('llega', id)
  if (!ya && de !== id && S.some((x) => x.id === id)) {
    vibra(5)
    suena.hoja()
  }
}
/** En las pestañas del cuaderno, cuál está abierta. */
export function marca(id) {
  for (const a of $$('#pestanas a')) a.hash === '#' + id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')
}

/** Pone el cuaderno donde diga el scroll. */
export function aplica({ ya = false } = {}) {
  if (!S.length || ['arriba', 'cuarto', 'buro'].includes(app.modo)) return
  const p = lugar()
  const i = Math.round(p)
  const abajo = scrollY > S[S.length - 1].y + innerHeight * 0.5
  const id = abajo ? 'gato' : S[i].id
  if (id !== app.aqui && (!destino || id === destino || ya)) entra(id, { ya })
  app.cuaderno?.va(hojaEn(p), { ya })
  // al irse la última hoja se hace de noche, y ahí se prende el gato
  const q = tope(1 - (gato.y - scrollY) / innerHeight, 0, 1)
  if (q !== aplica.q) {
    aplica.q = q
    raiz.style.setProperty('--al-gato', q.toFixed(3))
    app.cuaderno?.sombra(q)
  }
  if (app.cuaderno) app.cuaderno.oculta = q >= 1 || !['normal', 'regalo'].includes(app.modo)
  const v = tope(0.35 + (0.65 * (scrollY - (gato.y - innerHeight))) / (1.9 * innerHeight), 0, 1)
  const vuelo = q > 0 ? (calma ? 1 : v) : 0
  if (vuelo !== aplica.vuelo) {
    aplica.vuelo = vuelo
    di('vuelo', vuelo)
    app.ciudad?.vuela(vuelo, { ya: true })
  }
  const sube = scrollY > gato.y + gato.alto - innerHeight * 0.96
  if (sube !== aplica.sube) $('#gato').classList.toggle('se-va', (aplica.sube = sube))
  // de ahí para abajo las pestañas se guardan, y cuando el papel tapa todo lo de atrás descansa
  const fuera = q > 0.45
  if (fuera !== aplica.fuera) raiz.classList.toggle('fuera', (aplica.fuera = fuera))
  const tapado = scrollY >= papel
  if (app.escena && app.escena.oculta !== tapado) {
    app.escena.oculta = tapado
    app.escena.pide()
  }
}

/** Si se quedó a media hoja, se acaba de voltear hacia donde iba. */
function acomoda(insiste) {
  if (conDedo || !S.length || !app.cuaderno || app.modo !== 'normal') return
  const p = lugar()
  if (destino) {
    const { y } = S.find((x) => x.id === destino)
    if (Math.abs(scrollY - y) < 1.5) return
    // si se trabó en el camino se le da un momento, y si de plano no sigue, se le vuelve a pedir
    if (insiste) scrollTo({ top: y, behavior: calma ? 'instant' : 'smooth' })
    else parado = setTimeout(acomoda, 450, true)
    return
  }
  if (scrollY <= S[0].y || scrollY >= S[S.length - 1].y) return
  const f = p - Math.floor(p)
  if (f < 0.004 || f > 0.996) return
  const i = rumbo > 0 ? (f > 0.14 ? Math.ceil(p) : Math.floor(p)) : f < 0.86 ? Math.floor(p) : Math.ceil(p)
  scrollTo({ top: S[i].y, behavior: calma ? 'instant' : 'smooth' })
}

export const sigue = () => {
  if (!marco) marco = requestAnimationFrame(() => {
    marco = 0
    aplica()
  })
}
addEventListener('scroll', () => {
  if (scrollY !== anteriorY) rumbo = scrollY > anteriorY ? 1 : -1
  anteriorY = scrollY
  sigue()
  clearTimeout(parado)
  parado = setTimeout(acomoda, 150)
}, { passive: true })
addEventListener('touchstart', () => {
  conDedo = true
  destino = null
}, { passive: true })
addEventListener('wheel', () => (destino = null), { passive: true })
for (const t of ['touchend', 'touchcancel']) addEventListener(t, (e) => {
  conDedo = e.touches.length > 0
  clearTimeout(parado)
  parado = setTimeout(acomoda, 150)
}, { passive: true })

/** Cuando algo cambió de verdad (otro color, otro tamaño de ventana) y hay que volver a poner todo. */
export function repon({ ya = false } = {}) {
  di('repon')
  mideSecciones()
  const id = app.aqui
  aplica({ ya })
  if (id === app.aqui) entra(id, { ya: true })
}

/** Prender o apagar la lámpara de la hoja en la que vas. Apagada, amanece y se ve de qué color es su plástico. */
export function luz(si, { ya = false } = {}) {
  app.apagado = !si
  const h = hojaDe(app.aqui)
  // la que dejaste apagada en otra hoja se prende también: al volver, el botón y la lámpara dicen lo mismo
  if (app.cuaderno) {
    HOJAS.forEach((_, i) => app.cuaderno.prende(i, si || i !== h))
    if (h !== undefined) app.cuaderno.amanece(h, !si, { ya })
  }
  if (enVivo(app.aqui)) app.escena?.foquito(si, { ya })
  const b = $('#foco')
  b.setAttribute('aria-pressed', si)
  b.firstElementChild.textContent = si ? 'Apagar la lámpara' : 'Prender la lámpara'
  $('#apagarla').textContent = si ? 'Verla apagada' : 'Verla prendida'
  $('#apagarla').setAttribute('aria-pressed', !si)
}

// ── Con el teclado ──
// Al volver a la pestaña el navegador enfoca otra vez lo último que tocaste. Eso no es pedir ir ahí
let dejado = null
addEventListener('blur', () => (dejado = document.activeElement))
addEventListener('focus', () => setTimeout(() => (dejado = null), 80))
// Llegar a un botón de otra hoja la trae
document.addEventListener('focusin', (e) => {
  if (e.target === dejado || !app.cuaderno) return // sin cuaderno las hojas son una página normal: el navegador ya sabe llegar
  const f = e.target.closest?.('.ficha, .pagina')
  if (f && f.id !== app.aqui && S.some((x) => x.id === f.id)) irA(f.id, { ya: true })
})
// AvPág, RePág, la barra y las flechas van de hoja en hoja
addEventListener('keydown', (e) => {
  const hacia = ['PageDown', 'ArrowDown', 'ArrowRight'].includes(e.key) || (e.key === ' ' && !e.shiftKey) ? 1 : ['PageUp', 'ArrowUp', 'ArrowLeft', ' '].includes(e.key) ? -1 : 0
  if (!hacia || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || app.ocupada || app.modo !== 'normal') return
  if (e.target.closest?.(e.key === ' ' ? 'a, button, input, textarea, select, summary, dialog, [role=tab], [role=radio]' : 'textarea, select, input, dialog, #taller, [role=radiogroup], [role=tablist]')) return
  const va = S[S.findIndex((x) => x.id === (destino || app.aqui)) + hacia]
  if (!va || app.aqui === 'gato' || !S.some((x) => x.id === app.aqui)) return
  e.preventDefault()
  irA(va.id)
})
export { HOJAS, ancha, disenoDe, oye }
