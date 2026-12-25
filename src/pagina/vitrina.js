/* Cómo se pinta la repisa. La pared va en un lienzo ligero por lugar, con la luz de todas las lámparas de junto; la lámpara va aparte, encima, una apagada
   y otra prendida. Así prender una es subirle la opacidad, y correr la tabla no vuelve a pintar nada. */
import * as L from '../../motor/index.js'
import { RAMPAS, papelDe, rampaDe } from '../cuaderno/tinte.js'
import { $, $$, calma } from './util.js'

export const LUGAR = 8.2 / 3 // lo que mide de ancho el lugar de cada lámpara, en decímetros
const [ABAJO, ARRIBA] = [-1.15, 4.85] // de dónde a dónde llega la foto
const PISO = -0.18 // dónde se paran
export const K = 1.5 // pixeles por milímetro de cada retrato
const lienzo = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })

// ── Los retratos: se pintan en otro hilo, y se guardan los últimos ──
let hilo
let n = 0
const espera = new Map()
function pinta(codigo, k) {
  return new Promise((ya) => {
    if (hilo === undefined) {
      try {
        hilo = new Worker(new URL('./retratos.js', import.meta.url), { type: 'module' })
        hilo.onmessage = ({ data }) => { espera.get(data.n)?.ya(data.r); espera.delete(data.n) }
        hilo.onerror = () => { // sin otro hilo se pintan aquí, de a una
          hilo = null
          for (const x of espera.values()) aqui(x.codigo, x.k).then(x.ya)
          espera.clear()
        }
      } catch {
        hilo = null
      }
    }
    if (!hilo) return void aqui(codigo, k).then(ya)
    espera.set(++n, { ya, codigo, k })
    hilo.postMessage({ n, codigo, k })
  })
}
let cola = Promise.resolve()
const aqui = (codigo, k) => (cola = cola.then(async () => {
  await new Promise((r) => (globalThis.requestIdleCallback ? requestIdleCallback(r, { timeout: 400 }) : setTimeout(r, 30)))
  const { retrata } = await import('./retrato.js')
  const d = L.descifra(codigo)
  return d && retrata(d, k)
}))
const guardados = new Map() // del más viejo al más nuevo, y nada más los que caben en un teléfono
export function retrato(codigo, k = K) {
  const cual = codigo + k
  const r = guardados.get(cual) || pinta(codigo, k)
  guardados.delete(cual)
  guardados.set(cual, r)
  if (guardados.size > 18) guardados.delete(guardados.keys().next().value)
  return r
}
/** Pone los pixeles de un retrato en un lienzo. */
export function revela(px, r, c = lienzo(r.w, r.h)) {
  c.width = r.w
  c.height = r.h
  c.getContext('2d').putImageData(new ImageData(px, r.w, r.h), 0, 0)
  return c
}

// ── La pared: a un pixel por punto y ya a la medida. Es madera a media luz, lo fino es la lámpara ──
const foto = {}
const pared = { w: 0, h: 0, fondo: null, sombra: null, parches: new Map() }
const PASOS = [0, 0.15, 0.35, 0.6, 0.8, 0.93, 1]
export const traeFotos = () => Promise.all(['fondo', 'luz', 'gato'].map((q) => new Promise((ya, no) => {
  const i = new Image()
  i.onload = () => ya((foto[q] = i))
  i.onerror = no
  i.src = `./repisa/${q}.webp`
})))
/** Se pierde hacia arriba, en el color de la sección. */
function aLaMedida(im, w, h, orilla) {
  const c = lienzo(w, h)
  const x = c.getContext('2d', { alpha: false })
  x.imageSmoothingQuality = 'high'
  x.drawImage(im, 0, 0, w, h)
  const g = x.createLinearGradient(0, 0, 0, h * 0.27)
  g.addColorStop(0, `rgb(${orilla})`)
  g.addColorStop(1, `rgb(${orilla} / 0)`)
  x.fillStyle = g
  x.fillRect(0, 0, w, h * 0.27)
  return c
}
/** `ancho`: lo que mide un lugar en la pantalla. Dice si cambió: en un celular también avisa la barra del navegador cuando se esconde, y ahí no hay nada que rehacer. */
export function ajusta(ancho) {
  const w = Math.round(ancho)
  if (!w || w === pared.w) return false
  const h = Math.round((w * (ARRIBA - ABAJO)) / LUGAR)
  const e = w / LUGAR
  const sombra = lienzo(Math.round(1.56 * e), Math.round(0.34 * e))
  const x = sombra.getContext('2d')
  x.scale(sombra.width / 2, sombra.height / 2)
  const g = x.createRadialGradient(1, 1, 0, 1, 1, 1)
  g.addColorStop(0, 'rgb(0 0 0 / 0.62)')
  g.addColorStop(1, 'rgb(0 0 0 / 0)')
  x.fillStyle = g
  x.fillRect(0, 0, 2, 2)
  Object.assign(pared, { w, h, sombra, fondo: aLaMedida(foto.fondo, w * 6, h, '7 6 10'), parches: new Map() })
  return true
}
/** Lo que una lámpara de ese color le da a la pared. */
function parche(color) {
  if (pared.parches.has(color)) return pared.parches.get(color)
  const R = papelDe(RAMPAS[color] || rampaDe(L.colorDe(color).luz))
  const c = lienzo(foto.luz.width, foto.luz.height)
  const x = c.getContext('2d', { willReadFrequently: true })
  x.drawImage(foto.luz, 0, 0)
  const im = x.getImageData(0, 0, c.width, c.height)
  const T = new Uint8ClampedArray(1024)
  for (let v = 0; v < 256; v++) {
    let i = 1
    while (i < 6 && PASOS[i] < v / 255) i++
    const f = (v / 255 - PASOS[i - 1]) / (PASOS[i] - PASOS[i - 1])
    for (let j = 0; j < 3; j++) T[v * 4 + j] = (R[i - 1][j] + (R[i][j] - R[i - 1][j]) * f) * Math.min(1, v / 14)
  }
  for (let i = 0; i < im.data.length; i += 4) {
    const v = im.data[i] * 4
    im.data[i] = T[v]
    im.data[i + 1] = T[v + 1]
    im.data[i + 2] = T[v + 2]
  }
  x.putImageData(im, 0, 0)
  const p = aLaMedida(c, Math.round((pared.w * 10) / LUGAR), pared.h, '0 0 0')
  pared.parches.set(color, p)
  return p
}
/** Deja lista la luz de esos colores, de a una por cuadro: así, ir llegando a la repisa no se traba. */
export async function prepara(ancho, colores) {
  ajusta(ancho)
  for (const c of colores) {
    await new Promise(requestAnimationFrame)
    parche(c)
  }
}
export function pintaPared(t, i) {
  const q = t.lugares[i]
  if (!q?.ve || !q.c.width || !pared.fondo) return
  const { x } = q
  const { w, h, sombra } = pared
  x.globalCompositeOperation = 'source-over'
  x.globalAlpha = 1
  x.drawImage(pared.fondo, ((i + t.corre) % 6) * w, 0, w, h, 0, 0, w, h)
  // la de junto también alumbra aquí
  x.globalCompositeOperation = 'screen'
  for (let j = Math.max(0, i - 2); j <= Math.min(t.lugares.length - 1, i + 2); j++) {
    const o = t.lugares[j]
    if (!o.luz) continue
    const p = parche(o.color)
    x.globalAlpha = o.luz
    x.drawImage(p, Math.round((j - i + 0.5) * w - p.width / 2), 0)
  }
  if (!q.oscura || q.luz >= 1) return
  x.globalCompositeOperation = 'source-over' // apagada, le hace sombra a la tabla
  x.globalAlpha = 1 - q.luz
  x.drawImage(sombra, Math.round((w - sombra.width) / 2), Math.round(((ARRIBA - PISO + 0.03) / (ARRIBA - ABAJO)) * h - sombra.height / 2))
}

// ── Lo que está parado en la tabla ──
/** Todo en porcentajes: si cambia el ancho, se acomoda solo. `k`: pixeles por decímetro del dibujo. */
function para(q, c, { cx, pie }, k) {
  const pct = (v) => `${(v * 100).toFixed(3)}%`
  c.className = 'parada'
  c.setAttribute('aria-hidden', 'true')
  Object.assign(c.style, { width: pct(c.width / k / LUGAR), left: pct(0.5 - cx / k / LUGAR), top: pct((ARRIBA - PISO - pie / k) / (ARRIBA - ABAJO)) })
  $('.vitrina', q.li).append(c)
  return c
}
function alumbra(q) {
  if (q.oscura && q.libre) q.oscura.style.opacity = 0.6
  if (q.clara) q.clara.style.opacity = Math.min(1, q.luz * 1.25)
}
/** Llegó a la vista. `codigo`: el de la lámpara que va aquí, si hay. */
export function entra(t, i, codigo) {
  const q = t.lugares[i]
  q.c.width = pared.w
  q.c.height = pared.h
  if (q.gato) sienta(q)
  pintaPared(t, i)
  if (codigo) retrato(codigo).then((r) => {
    if (!r || !q.ve || q.oscura) return
    q.oscura = para(q, revela(r.apagada, r), r, K * 100)
    if (!q.libre) q.clara = para(q, revela(r.prendida, r), r, K * 100)
    alumbra(q)
    if (!calma) for (const c of [q.oscura, q.clara]) c?.animate([{ opacity: 0 }, {}], 340)
    pintaPared(t, i)
  })
}
/** Salió de la vista: suelta toda su memoria. */
export function sale(q) {
  q.oscura = q.clara = q.anima = null
  for (const c of [q.c, ...$$('.parada', q.li)]) c.width = c.height = 0
  $('.vitrina', q.li).replaceChildren(q.c)
}
/** El gato: dieciséis posturas, a ocho por segundo. */
function sienta(q) {
  const [w, h] = [foto.gato.width / 8, foto.gato.height / 2]
  const x = para(q, lienzo(w, h), { cx: w * 0.44, pie: h * 0.955 - 3.3 }, 110).getContext('2d')
  q.anima = () => {
    const f = calma ? 0 : Math.floor(performance.now() / 125) % 16
    x.clearRect(0, 0, w, h)
    x.drawImage(foto.gato, (f % 8) * w, (f >> 3) * h, w, h, 0, 0, w, h)
  }
  q.anima()
}
/** La luz de una, de como esté a `hasta`. */
export function anda(t, i, hasta, ms = 420) {
  const q = t.lugares[i]
  const de = q.luz
  const id = (q.va = {})
  const pon = (v) => {
    q.luz = v
    alumbra(q)
    for (let j = i - 2; j <= i + 2; j++) if (t.lugares[j]) pintaPared(t, j) // hasta ahí llega su luz
  }
  if (calma || Math.abs(hasta - de) < 0.01) return pon(hasta)
  const t0 = performance.now()
  const f = (ya) => {
    if (q.va !== id) return
    const p = Math.min(1, Math.max(0, ya - t0) / ms)
    // prende como foco viejo: un parpadeo y se queda
    pon(de + (hasta - de) * (hasta > de ? (p < 0.16 ? p * 3.4 : p < 0.3 ? 0.2 : 1 - (1 - (p - 0.3) / 0.7) ** 3) : 1 - (1 - p) ** 3))
    if (p < 1) requestAnimationFrame(f)
  }
  requestAnimationFrame(f)
}
