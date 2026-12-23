/* La coreografía: el scroll escoge, la escena hace lo suyo
   La portada y las lámparas viven en un escenario que no se mueve. Bajar no arrastra nada: solo dice cuál sigue, y el cambio
   corre a su propio paso, así que se ve igual de bien si bajas de golpe, a tirones o con un celular lento.
   Lo único que va pegado al dedo es lo que se siente bien pegado al dedo: la lámpara gira y la cámara se acerca un poco. */
import { PRIMERA } from '../../motor/index.js'
import { mitades } from '../escena/rotulo.js'
import { app, di, disenoDe, modeloDe } from './app.js'
import { ENCUADRE, VELO, lugarDelLetrero } from './encuadres.js'
import { alumbra } from './letras.js'
import { suena } from './sonido.js'
import { $, $$, ancha, calma, raiz, tope, vibra } from './util.js'

let S = [] // las paradas: { id, y: a dónde se baja para verla, desde: desde dónde manda }
let H = 0
let s = 0
let marco = 0
let vueloAntes = -1
let destino = null // a dónde va un salto: lo de en medio no se enciende
let cambio = 0 // cuándo fue el último cambio de lámpara
let espera = 0
const tipo = (id) => (ENCUADRE[id] ? id : 'modelo')
const esLampara = (id) => !!modeloDe(id)
const conEscena = () => !!app.escena

/** Lo que queda libre en la portada entre el título y lo de abajo. Con la lámpara ya dibujada no cambia: se queda donde la dibujaste. */
function mideHueco() {
  if (ancha() || !conEscena()) return
  const antes = $('#pie-antes')
  const pie = $('#pie-regalo') || antes
  const h = app.hueco
  if (pie.hidden && h && h.w === innerWidth && Math.abs(h.h - innerHeight) < 0.25 * h.h) return
  const era = pie.hidden
  pie.hidden = false
  const y = (e, donde) => e.getBoundingClientRect()[donde] - $('.escenario').getBoundingClientRect().top
  app.hueco = { arriba: y($('#portada h1'), 'bottom'), abajo: y(pie, 'top'), w: innerWidth, h: innerHeight }
  pie.hidden = era
  if (!h || Math.abs(h.arriba - app.hueco.arriba) + Math.abs(h.abajo - app.hueco.abajo) > 2) di('hueco')
}
export function mideSecciones() {
  H = innerHeight
  mideHueco()
  const arriba = (e) => e.getBoundingClientRect().top + scrollY
  S = []
  const teatro = $('#teatro')
  if (conEscena() && teatro) {
    const y0 = arriba(teatro)
    const paso = $('.paso', teatro).offsetHeight || H * 0.8
    const fichas = $$('.ficha', teatro)
    S.push({ id: 'portada', y: y0, desde: -1e9 })
    fichas.forEach((f, i) => S.push({ id: f.id, y: y0 + (i + 1) * paso, desde: y0 + paso * (i ? i + 0.5 : 0.2) }))
    // hasta dónde llega lo libre arriba de la ficha más alta: ahí cabe la lámpara
    if (fichas.length && !ancha()) app.libre = Math.min(...fichas.map((f) => $('.texto', f).offsetTop)) - 6
    const t = $('#taller')
    // en un celular chico la hoja no cabe entera: se llega hasta donde todavía se ve la lámpara
    const alFinal = t ? arriba(t) + Math.max(0, t.offsetHeight - H) : 0
    if (t) S.push({ id: 'taller', y: !ancha() ? Math.min(alFinal, arriba($('#panel')) - 216) : alFinal, desde: y0 + (fichas.length + 0.42) * paso })
  } else for (const e of $$('[data-escena]')) if (e.id !== 'gato') S.push({ id: e.dataset.escena, y: arriba(e), desde: arriba(e) - 0.5 * H })
  const g = $('#gato')
  if (g) S.push({ id: 'gato', y: arriba(g), desde: arriba(g) - 0.5 * H, alto: g.offsetHeight })
}

/** Cuál manda en ese punto. En la mera raya se queda la que ya estaba, para que no parpadee. */
function activa(y) {
  let i = 0
  for (let k = 1; k < S.length; k++) if (y >= S[k].desde) i = k
  const ya = S.findIndex((x) => x.id === app.aqui)
  if (ya >= 0 && Math.abs(i - ya) === 1 && Math.abs(y - S[Math.max(i, ya)].desde) < 0.025 * H) i = ya
  return i
}

/** Baja o sube hasta una parada. */
export function irA(id, { ya = calma } = {}) {
  if (!S.length) mideSecciones()
  const x = S.find((q) => q.id === id)
  if (!x) return document.getElementById(id)?.scrollIntoView({ behavior: ya ? 'auto' : 'smooth' })
  const y = x.id === 'gato' ? x.y + Math.max(0, x.alto - H) * 0.94 : x.y
  if (ya) destino = null
  if (!ya && Math.abs(y - scrollY) > 4 && conEscena()) {
    destino = id
    clearTimeout(irA.t)
    irA.t = setTimeout(() => {
      destino = null
      sigue()
    }, 1400)
    entra(id)
  }
  scrollTo({ top: y, behavior: ya ? 'instant' : 'smooth' })
}

export function luz(noche, op) {
  const e = app.escena
  if (!e) noche = false
  const cambia = e && e.noche !== noche
  e?.luz(noche, op)
  // los textos esperan a que el fuego pase por donde están, y ya entonces cambian de color
  if (cambia && !op?.ya && !calma) {
    raiz.classList.add('onda')
    noche ? suena.quema() : suena.moja()
    clearTimeout(luz.t)
    luz.t = setTimeout(cruzo, 2600)
  } else cruzo()
}
/** La onda ya pasó por los textos. */
function cruzo() {
  clearTimeout(luz.t)
  const noche = !!app.escena?.noche
  raiz.classList.remove('onda')
  raiz.dataset.luz = noche ? 'noche' : 'dia'
  const b = $('#apagador')
  b.setAttribute('aria-pressed', noche)
  b.lastElementChild.textContent = noche ? 'Apagar' : 'Prender'
  $('meta[name=theme-color]').content = noche ? '#1a0b05' : '#cdb27c'
}

/** Lo llama la escena en cada cuadro. */
export const sigueLaOnda = (e) => raiz.classList.contains('onda') && e.onda > (ancha() ? 0.77 : 0.64) && cruzo() // en ancho los textos quedan más lejos de la lámpara

const disenoEn = (id) => (id === 'portada' ? (app.dibujada ? app.mio : null) : esLampara(id) ? disenoDe(id) : app.mio)

/** Los textos cambian en su lugar: se apaga uno y se prende el otro. */
function telon(id) {
  const t = $('#teatro')
  if (!t) return
  t.dataset.va = id === 'portada' ? 'portada' : esLampara(id) ? 'lamparas' : 'fuera'
  for (const f of $$('.ficha', t)) f.classList.toggle('va', f.id === id)
  marca(id)
}
/** En la repisa, cuál está prendida. */
export function marca(id) {
  for (const a of $$('.repisa a')) a.hash === '#' + id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')
}
/** Una parada nueva: primero los textos, y si la escena está libre, también ella. */
function entra(id) {
  const de = app.aqui
  if (id === de) return
  app.aqui = id
  cambio = performance.now()
  telon(id)
  di('llega', id)
  monta(id, { de })
  if (esLampara(id)) vibra(5)
}

/** Pone la escena de una parada: la lámpara, la cámara, la luz y el letrero de la pared. */
function monta(id, { ya = false, de = null } = {}) {
  const e = app.escena
  if (!e || app.ocupada || app.modo !== 'normal') return
  e.encuadra(ENCUADRE[tipo(id)](), ya)
  e.velo(VELO[tipo(id)](), ya)
  const m = modeloDe(id)
  const d = disenoEn(id)
  e.enfoca(d ? 1 : 0, ya)
  e.letrero(m && d ? mitades(m.hoy ? 'hoy' : m.nombre) : null, { ya, lugar: lugarDelLetrero() })
  $('#tinta').style.visibility = id === 'portada' ? '' : 'hidden'
  $('#notas').classList.remove('ver')
  clearTimeout(monta.t)
  if (id === 'taller') monta.t = setTimeout(() => app.aqui === 'taller' && $('#notas').classList.add('ver'), ya || calma ? 0 : 900)
  if (!d) {
    if (id === 'portada') e.pon(PRIMERA, { ms: ya || e.impreso < 0.03 ? 0 : 560 })
    e.imprime(0, { ya, segundos: 0.9 })
    if (e.noche) luz(false, { ya })
    return
  }
  e.pon(d, { ms: ya || e.impreso < 0.03 ? 0 : 1000 })
  e.imprime(1, { ya, segundos: 1.3 })
  if (e.noche === app.apagado) luz(!app.apagado, { ya })
  if (!ya && (esLampara(id) || id === 'portada')) setTimeout(() => app.aqui === id && !app.apagado && e.polilla(3 + Math.random() * 1.6), e.noche && de !== 'portada' ? 500 : 1500)
  if (!ya && !calma && de) e.gira(0, S.findIndex((x) => x.id === id) >= S.findIndex((x) => x.id === de) ? 2.1 : -2.1)
}

/** Pone la escena que toca para ese punto de la página. */
export function aplica(y = s, { fuerza = false, ya = false } = {}) {
  const e = app.escena
  if (!S.length || ['arriba', 'cuarto', 'buro'].includes(app.modo)) return // hay algo encima de toda la página: abajo no se cambia nada
  const i = activa(fuerza ? y : scrollY) // quién va lo dice el dedo, sin suavizar: la respuesta es inmediata
  const id = S[i].id
  if (destino && !fuerza) {
    if (id === destino) destino = null
  } else if (id !== app.aqui) {
    // si vas bajando de golpe, las de en medio no se encienden: se espera a ver dónde te quedas
    const hace = performance.now() - cambio
    const falta = Math.abs(scrollY - y) > 0.4 * H && hace < 450 ? 60 : 190 - hace
    clearTimeout(espera)
    if (fuerza || calma || falta <= 0) {
      if (fuerza) {
        app.aqui = id
        telon(id)
        di('llega', id)
      } else entra(id)
    } else espera = setTimeout(sigue, falta)
  }
  if (fuerza) {
    telon(id)
    monta(id, { ya })
  }
  if (!e || app.ocupada || app.modo !== 'normal') return
  // lo que sí va con el dedo: un acercamiento leve mientras pasas por cada una
  const x = S[i]
  const sig = S[i + 1]
  e.empuja(esLampara(id) && sig && !calma ? tope((y - x.y) / (H * 0.8), -0.5, 0.5) : 0)
  // y el vuelo hacia el gato, que dura toda su sección
  const g = S.find((q) => q.id === 'gato')
  const v = g ? tope((y - (g.y - 0.5 * H)) / (1.3 * H), 0, 1) : 0
  const vuelo = calma ? Math.round(v) : v
  if (Math.abs(vuelo - vueloAntes) > 0.0002 || fuerza) {
    vueloAntes = vuelo
    app.ciudad?.vuela(vuelo, { ya: true })
    di('vuelo', vuelo)
  }
  // cuando la hoja que sigue empieza a subir, las letras del gato se apagan en su lugar en vez de irse sobre él
  if (g) {
    const sube = y > g.y + g.alto - H * 0.96
    if (sube !== aplica.sube) $('#gato').classList.toggle('se-va', (aplica.sube = sube))
  }
}

function paso() {
  marco = 0
  const dif = scrollY - s
  if (Math.abs(dif) < 0.4) s = scrollY
  else {
    s += dif * (calma ? 1 : 0.24)
    marco = requestAnimationFrame(paso)
  }
  aplica(s)
}
export const sigue = () => {
  if (!marco) marco = requestAnimationFrame(paso)
}
/** Cuando algo cambió de verdad (otro color, otro tamaño de ventana) y hay que volver a poner todo. */
export function repon({ ya = false } = {}) {
  di('repon')
  mideSecciones()
  s = scrollY
  aplica(s, { fuerza: true, ya })
}
addEventListener('scroll', sigue, { passive: true })

// ── Con el teclado ──
// Al volver a la pestaña el navegador enfoca otra vez lo último que tocaste. Eso no es pedir ir ahí
let dejado = null
addEventListener('blur', () => (dejado = document.activeElement))
addEventListener('focus', () => setTimeout(() => (dejado = null), 80))
// Llegar a un botón de otra lámpara la trae
document.addEventListener('focusin', (e) => {
  if (!conEscena() || e.target === dejado) return
  const f = e.target.closest?.('.ficha')
  if (f) f.id !== app.aqui && irA(f.id, { ya: true })
  else if (e.target.closest?.('.repisa')) !esLampara(app.aqui) && app.modelos[0] && irA(app.modelos[0].id, { ya: true })
  else if (e.target.closest?.('#portada') && app.aqui !== 'portada') irA('portada', { ya: true })
})
// AvPág, RePág y la barra van de una en una: con el salto del navegador se brincan lámparas
addEventListener('keydown', (e) => {
  const hacia = e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey) ? 1 : e.key === 'PageUp' || e.key === ' ' ? -1 : 0
  if (!hacia || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || !conEscena() || app.ocupada || app.modo !== 'normal') return
  if (e.target.closest?.(e.key === ' ' ? 'a, button, input, textarea, select, summary, dialog, [role=tab], [role=radio]' : 'textarea, select, dialog, input[type=range]')) return
  const va = S[S.findIndex((x) => x.id === (destino || app.aqui)) + hacia]
  if (!va || va.id === 'gato' || app.aqui === 'gato') return
  e.preventDefault()
  irA(va.id)
})

export { alumbra }
