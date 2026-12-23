/* Desde arriba: la cámara se sube al techo y dibujas cómo se ve la lámpara desde ahí.
   También es la mitad de la segunda persona cuando la hacen entre dos. */
import * as L from '../../motor/index.js'
import { app } from './app.js'
import { repon } from './coreografia.js'
import { aSolas, muestra, traeMotor } from './vivo.js'
import { pluma, trazador } from './pluma.js'
import { suena } from './sonido.js'
import { $, anima, calma, raiz, vibra } from './util.js'

const caja = $('#arriba')
const lienzo = $('#tinta-arriba')
const c = lienzo.getContext('2d')
let resuelve = null
let planta = null
let base = null
let otraVez = false

const nota = (t) => ($('#arriba-dice').textContent = t)
function limpia() {
  c.save()
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, lienzo.width, lienzo.height)
  c.restore()
}
/** Un compás marca hasta dónde llega y qué tanto ocupa el foco. */
function compas() {
  limpia()
  const aro = (r, raya) => {
    c.beginPath()
    for (let i = 0; i <= 72; i++) {
      const u = (i / 72) * Math.PI * 2
      const [x, y] = app.escena.proyecta(r * Math.cos(u), 50, r * Math.sin(u))
      i ? c.lineTo(x, y) : c.moveTo(x, y)
    }
    c.setLineDash(raya)
    c.stroke()
  }
  c.save()
  c.strokeStyle = '#2a160b'
  c.globalAlpha = 0.5
  c.lineWidth = 1.5
  aro(118, [9, 6, 2, 6])
  c.globalAlpha = 0.32
  aro(42, [3, 6])
  c.restore()
}

/** Abre el dibujo desde arriba para el diseño `d`. Regresa la planta, o null si se arrepintió. */
export async function dibujaArriba(d, { dice = 'Dibújala como si la vieras desde el techo.', boton = 'Así se queda' } = {}) {
  const e = await traeMotor()
  if (!e) return null
  base = d
  planta = null
  otraVez = false
  app.modo = 'arriba'
  raiz.dataset.modo = 'arriba'
  caja.hidden = false
  caja.classList.add('viva')
  $('#arriba-listo').textContent = boton
  $('#arriba-listo').hidden = true
  $('#arriba-no').textContent = 'Cancelar'
  nota(dice)
  aSolas(true)
  e.encuadra({}, true)
  e.luz(false, { ya: true })
  e.imprime(0, { ya: true })
  e.velo({ fuerza: 0 })
  await sube(1)
  const k = Math.min(2, devicePixelRatio || 1)
  lienzo.width = innerWidth * k
  lienzo.height = innerHeight * k
  c.setTransform(k, 0, 0, k, 0, 0)
  compas()
  return new Promise((r) => (resuelve = r))
}
let altura = 0
async function sube(p1) {
  const e = app.escena
  const p0 = altura
  const mira = { x: 0, y: 0.5, z: 0 }
  const pon = (p) => e.vuelo(p > 0.001 ? { p, dist: innerWidth < innerHeight ? 3.1 / (innerWidth / innerHeight) : 3.9, el: 1.5, az: 0, mira, cx: 0.5, cy: 0.5 } : null)
  await anima(900, (t) => {
    const q = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2
    pon((altura = p0 + (p1 - p0) * q))
  })
  e.ya()
}
async function cierra(valor) {
  limpia()
  $('#arriba-listo').hidden = true
  caja.classList.remove('viva')
  await sube(0)
  caja.hidden = true
  delete raiz.dataset.modo
  app.modo = 'normal'
  aSolas(false)
  const r = resuelve
  resuelve = null
  if (valor === null) {
    if (app.dibujada) muestra(app.mio, { ya: true })
    repon()
  }
  r?.(valor)
}

trazador(lienzo, {
  puede: () => !!resuelve,
  alEmpezar() {
    if (otraVez) {
      app.escena.imprime(0, { ya: true })
      otraVez = false
    }
    $('#arriba-listo').hidden = true
    compas()
  },
  alMover(t) {
    compas()
    pluma(c, t)
    suena.raya(t[t.length - 1].v || 0)
  },
  alTerminar(t) {
    suena.raya(0)
    const p = L.desdeArriba(t.map((q) => app.escena.aMesa(q.x, q.y, 50)))
    if (!p) {
      compas()
      return nota('Dale toda la vuelta al foco, no importa si no cierra.')
    }
    planta = p
    vibra(8)
    // se cierra sola y crece desde la mesa
    const d = L.resuelve({ ...base, planta: p, marca: 1, lados: 0, colores: base.colores })
    app.escena.pon(d, { ms: 0 })
    app.escena.imprime(1, { segundos: 1 })
    suena.papel()
    otraVez = true
    setTimeout(limpia, calma ? 0 : 420)
    nota('Si no te gustó, dibújala encima.')
    $('#arriba-listo').hidden = false
  },
})
$('#arriba-listo').onclick = () => cierra(planta)
$('#arriba-no').onclick = () => cierra(null)
addEventListener('keydown', (e) => e.key === 'Escape' && resuelve && cierra(null))
