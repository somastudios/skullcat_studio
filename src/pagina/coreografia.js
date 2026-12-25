/* La coreografía: el cuaderno está quieto en la mesa y bajar te lleva de hoja en hoja
   Cada parada es una hoja, o una lámpara nueva del estudio en la hoja del pueblo. Mientras jalas, la luz se va bajando y nada más se mueve.
   Pasando de cierto punto ya te fuiste: la luz corre por el cable hasta la que sigue, aunque sueltes o sigas.
   Con el dedo no se usa el scroll del navegador: cada teléfono lo frena distinto y unos lo regresan. Con rueda, teclado o barra, sí. */
import { HOJAS } from '../cuaderno/index.js'
import { DIA, RAMPAS, rampaDe, tono } from '../cuaderno/tinte.js'
import { app, di, disenoDe, modeloDe, oye } from './app.js'
import { suena } from './sonido.js'
import { $, $$, ancha, calma, raiz, tope, vibra } from './util.js'

/** La hoja de cada lámpara. Las que suba el estudio después van en el pueblo, con la lámpara en vivo. */
const HOJA_DE = { 'mod-01': 1, 'mod-02': 2, 'mod-03': 3, 'mod-04': 4, 'mod-05': 5 }
export const PUEBLO = 6
const conMouse = matchMedia('(pointer: fine)').matches
/** Qué tanto hay que jalar para irse a la otra hoja. Con rueda, un solo paso. */
const yaTeFuiste = () => (conMouse ? Math.min(0.2, 80 / P) : 0.2)
let S = [] // las paradas: { id, hoja, y }
let P = 1 // cuánto se baja por hoja
let y0 = 0
let gato = { y: 0, alto: 0 }
let papel = 0 // dónde empieza la última hoja, la de las dudas
let marco = 0
let parado = 0
let conDedo = false
let destino = null // la parada a la que vas solo. Mientras llegas, nadie más decide, salvo tu dedo
let parada = 0 // en cuál estás
let viene = null // de cuál te fuiste, mientras el scroll todavía no llega a la nueva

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
  const L = [{ id: 'portada', hoja: 0 }, ...app.modelos.map((m) => ({ id: m.id, hoja: HOJA_DE[m.id] ?? PUEBLO })), { id: 'tuya', hoja: PUEBLO }, { id: 'caja', hoja: 7 }]
  // una marca por parada: ahí se detiene el scroll solo, aunque lo avientes
  const marcas = $('#paradas')
  if (marcas.childElementCount !== L.length) marcas.innerHTML = L.map((_, i) => `<i style="--i:${i}"></i>`).join('')
  libro.style.setProperty('--hojas', L.length - 1)
  P = $('.paso', libro).getBoundingClientRect().height || innerHeight // sin redondear: por ocho hojas, un medio pixel se nota
  S = L.map((x, i) => ({ ...x, y: y0 + i * P }))
  const g = $('#gato').getBoundingClientRect()
  gato = { y: g.top + scrollY, alto: g.height }
  papel = $('#llega').getBoundingClientRect().top + scrollY
}

const lugar = (y = scrollY) => tope((y - y0) / P, 0, S.length - 1)

/** Ir a una parada. */
export function irA(id, { ya = calma } = {}) {
  if (id === 'taller') return app.abreTaller?.()
  if (!S.length) mideSecciones()
  const i = S.findIndex((q) => q.id === id)
  if (i < 0) {
    const e = document.getElementById(id)
    if (!e) return
    destino = null
    const y = e.getBoundingClientRect().top + scrollY + (id === 'gato' ? Math.max(0, e.offsetHeight - innerHeight) * 0.94 : 0)
    return scrollTo({ top: y, behavior: ya ? 'instant' : 'smooth' })
  }
  destino = id
  clearTimeout(irA.t)
  irA.t = setTimeout(() => (destino = null), 1200)
  // el scroll se pone de una vez en su lugar: lo que se mueve es la luz, y va derecho aunque la hoja esté lejos
  parada = i
  viene = null
  scrollTo({ top: S[i].y, behavior: 'instant' })
  aplica({ ya })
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
  if (!ya && de !== id && S.some((x) => x.id === id) && S.some((x) => x.id === de)) {
    vibra(8)
    suena.corriente()
  }
}
/** En las pestañas del cuaderno, cuál está abierta. */
export function marca(id) {
  for (const a of $$('#pestanas a')) a.hash === '#' + id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')
  $('#abre-caja').classList.toggle('aqui', id === 'caja')
}

/** De lo que diga el scroll sale en qué parada estás. Regresa qué tanto vas jalando hacia otra. */
function decide(p) {
  const YA = yaTeFuiste()
  if (viene !== null) {
    const s = Math.sign(parada - viene)
    if (Math.abs(p - parada) < YA) viene = null // ya llegó
    else if ((p - viene) * s < YA / 2) (parada = viene), (viene = null) // te arrepentiste
    else if ((p - parada) * s > YA) (viene = parada), (parada += s)
    return 0
  }
  const d = p - parada
  if (Math.abs(d) <= YA) return Math.abs(d) / YA
  viene = parada
  parada = tope(parada + Math.sign(d) * Math.max(1, Math.round(Math.abs(d))), 0, S.length - 1)
  if (Math.abs(p - parada) < YA) viene = null
  return 0
}

/** Pone el cuaderno donde diga el scroll. */
export function aplica({ ya = false } = {}) {
  if (!S.length || ['arriba', 'cuarto', 'buro'].includes(app.modo)) return
  const p = lugar()
  let jala = 0
  if (ya && !destino) (parada = Math.round(p)), (viene = null)
  else if (!destino) jala = decide(p)
  const abajo = scrollY > S[S.length - 1].y + innerHeight * 0.5
  const id = abajo ? 'gato' : S[parada].id
  if (id !== app.aqui) entra(id, { ya })
  if (app.cuaderno) {
    app.cuaderno.va(S[parada].hoja, { ya })
    // entre dos paradas que comparten hoja no hay a dónde mandar la luz: la lámpara se vuelve a imprimir ahí mismo
    const junto = S[parada + Math.sign(p - parada)]
    app.cuaderno.levanta(junto && junto.hoja !== S[parada].hoja ? jala : 0)
  }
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
    app.vuelo = aplica.vuelo = vuelo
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

/** Cuando el scroll se detiene, se acomoda en la parada que ya estás viendo. */
function acomoda() {
  if (conDedo || !S.length || !app.cuaderno || app.modo !== 'normal') return
  if (scrollY <= S[0].y || scrollY >= S[S.length - 1].y) return
  if (Math.abs(scrollY - S[parada].y) > 1.5) scrollTo({ top: S[parada].y, behavior: calma ? 'instant' : 'smooth' })
}

export const sigue = () => {
  if (!marco) marco = requestAnimationFrame(() => {
    marco = 0
    aplica()
  })
}
addEventListener('scroll', () => {
  sigue()
  clearTimeout(parado)
  parado = setTimeout(acomoda, 160)
}, { passive: true })
// ── El dedo: un jalón, una hoja ──
const JALON = 118 // cuántos pixeles hay que jalar para irse
let mano = null // { x, y, desde, dy, fue, sirve }
/** Hacia dónde se puede ir desde aquí. En las orillas se deja pasar: arriba se recarga la página y abajo sigue lo demás. */
const puede = (hacia) => app.modo === 'normal' && !app.ocupada && S[parada + hacia] && Math.abs(scrollY - S[parada].y) < 4
addEventListener('touchstart', (e) => {
  conDedo = true
  const t = e.touches[0]
  mano = t && e.touches.length === 1 && app.cuaderno && e.target.closest?.('.escenario') && !e.target.closest('#zona:not(.hecha), input') ? { x: t.clientX, y: t.clientY, desde: e.timeStamp, dy: 0, fue: false, sirve: null } : null
  if (!mano) destino = null
}, { passive: true })
addEventListener('touchmove', (e) => {
  if (!mano) return
  const t = e.touches[0]
  const dy = mano.y - t.clientY
  if (mano.sirve === null) {
    if (Math.abs(dy) < 5 && Math.abs(t.clientX - mano.x) < 5) return
    mano.sirve = Math.abs(dy) >= Math.abs(t.clientX - mano.x) && Boolean(puede(Math.sign(dy)))
    if (!mano.sirve) return void (mano = null)
  }
  if (e.cancelable) e.preventDefault()
  mano.dy = dy
  if (mano.fue) return
  const hacia = Math.sign(dy)
  const f = puede(hacia) ? Math.min(1, Math.abs(dy) / JALON) : 0
  if (f >= 1) vete(hacia)
  else app.cuaderno.levanta(S[parada + hacia] && S[parada + hacia].hoja !== S[parada].hoja ? f : 0)
}, { passive: false })
function vete(hacia) {
  if (mano) mano.fue = true
  irA(S[parada + hacia].id)
}
addEventListener('wheel', () => (destino = null), { passive: true })
for (const t of ['touchend', 'touchcancel']) addEventListener(t, (e) => {
  conDedo = e.touches.length > 0
  if (mano?.sirve && !mano.fue) {
    // un jalón corto pero con ganas también cuenta
    const hacia = Math.sign(mano.dy)
    const conGanas = t === 'touchend' && Math.abs(mano.dy) > 22 && Math.abs(mano.dy) / (e.timeStamp - mano.desde) > 0.2 // pixeles por milisegundo
    if (conGanas && puede(hacia)) vete(hacia)
    else app.cuaderno.levanta(0)
  }
  mano = null
  clearTimeout(parado)
  parado = setTimeout(acomoda, 160)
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
    HOJAS.forEach((_, i) => app.cuaderno.prende(i, si || i !== h, { ya: i !== h }))
    if (h !== undefined) app.cuaderno.amanece(h, !si, { ya })
  }
  if (enVivo(app.aqui)) app.escena?.foquito(si, { ya: ya || Boolean(app.cuaderno) }) // ella sigue a la luz de su hoja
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
