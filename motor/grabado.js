/* Lo que se le graba a una lámpara: una palabra o un dibujo hecho con el dedo, en relieve y alrededor.
   Las letras son de una sola línea, como tubo de neón: así miden lo mismo de ancho en todos lados y siempre salen impresas.
   Todo se vuelve lo mismo, trazos, y de los trazos sale un mapa de distancias en milímetros. Ese mapa lo leen la malla,
   el archivo de la impresora y el shader: por eso lo que se ve es lo que se imprime. */
import { TAU, contornoMide, silueta, suave, tope, vueltaEn } from './lampara.js'

const RAD = Math.PI / 180
// ── Las letras. Miden 10 de alto y se paran en 0 ──
const p = (...n) => Array.from({ length: n.length / 2 }, (_, i) => [n[i * 2], n[i * 2 + 1]])
const a = (cx, cy, rx, ry, de, hasta) => {
  const n = Math.max(3, Math.ceil(Math.abs(hasta - de) / 18))
  return Array.from({ length: n + 1 }, (_, i) => [cx + rx * Math.cos((de + ((hasta - de) * i) / n) * RAD), cy + ry * Math.sin((de + ((hasta - de) * i) / n) * RAD)])
}
const j = (...partes) => partes.flat()
const O = j(a(3.4, 6.6, 3.4, 3.4, 0, 180), a(3.4, 3.4, 3.4, 3.4, 180, 360), p(6.8, 6.6))
const A_ = [j(p(0, 0), a(3.3, 6.7, 3.3, 3.3, 180, 0), p(6.6, 0)), p(0, 3.8, 6.6, 3.8)]
const E = [p(5.4, 10, 0, 10, 0, 0, 5.4, 0), p(0, 5.1, 4.6, 5.1)]
const N = [p(0, 0, 0, 10, 6.4, 0, 6.4, 10)]
const U = [j(p(0, 10), a(3.3, 3.3, 3.3, 3.3, 180, 360), p(6.6, 10))]
const P_ = j(p(0, 0, 0, 10), a(3.3, 7.2, 2.8, 2.8, 90, -90), p(0, 4.4))
const agudo = (x) => p(x - 0.7, 11.9, x + 0.9, 13.4)
const punto = (x, y) => p(x, y, x, y + 0.02)
const estrella = Array.from({ length: 11 }, (_, i) => {
  const [r, u] = [i % 2 ? 2.3 : 5.4, (90 + i * 36) * RAD]
  return [5.1 + r * Math.cos(u), 4.9 + r * Math.sin(u)]
})
/** Cada una: sus trazos. Lo ancho se mide solo. */
const LETRAS = {
  A: A_, B: [j(p(0, 0, 0, 10), a(3, 7.6, 2.4, 2.4, 90, -90), p(0, 5.2)), j(p(3, 5.2), a(3.2, 2.6, 2.8, 2.6, 90, -90), p(0, 0))],
  C: [j(a(3.4, 6.6, 3.4, 3.4, 35, 180), a(3.4, 3.4, 3.4, 3.4, 180, 325))], D: [j(p(0, 0, 0, 10), a(2.8, 6.4, 3.7, 3.6, 90, 0), a(2.8, 3.6, 3.7, 3.6, 0, -90), p(0, 0))],
  E, F: [p(5.4, 10, 0, 10, 0, 0), p(0, 5.1, 4.4, 5.1)], G: [j(a(3.4, 6.6, 3.4, 3.4, 35, 180), a(3.4, 3.4, 3.4, 3.4, 180, 360), p(6.8, 4.7, 4, 4.7))],
  H: [p(0, 0, 0, 10), p(6.4, 0, 6.4, 10), p(0, 5.1, 6.4, 5.1)], I: [p(0, 0, 0, 10)], J: [j(p(4.6, 10), a(2, 2.6, 2.6, 2.6, 0, -155))],
  K: [p(0, 0, 0, 10), p(5.8, 10, 0, 4), p(2.1, 6.1, 6.2, 0)], L: [p(0, 10, 0, 0, 5.2, 0)], M: [p(0, 0, 0, 10, 3.9, 3.8, 7.8, 10, 7.8, 0)],
  N, Ñ: [...N, j(p(1.2, 11.9), a(2.3, 12.1, 1, 0.9, 170, 40), a(4.1, 12.9, 1, 0.9, 220, 350))], O: [O], P: [P_], Q: [O, p(4.2, 2.7, 7.2, -0.5)], R: [P_, p(3, 4.4, 6.2, 0)],
  S: [j(a(3, 7.6, 2.7, 2.4, 22, 270), a(3, 2.6, 3, 2.6, 90, -158))], T: [p(0, 10, 6.6, 10), p(3.3, 10, 3.3, 0)], U, V: [p(0, 10, 3.4, 0, 6.8, 10)],
  W: [p(0, 10, 2.5, 0, 5, 7.6, 7.5, 0, 10, 10)], X: [p(0, 0, 6.4, 10), p(0, 10, 6.4, 0)], Y: [p(0, 10, 3.4, 4.8, 6.8, 10), p(3.4, 4.8, 3.4, 0)], Z: [p(0, 10, 6, 10, 0, 0, 6.2, 0)],
  Á: [...A_, agudo(3.3)], É: [...E, agudo(2.7)], Í: [p(0, 0, 0, 10), agudo(0)], Ó: [O, agudo(3.4)], Ú: [...U, agudo(3.3)], Ü: [...U, punto(1.9, 12.5), punto(4.7, 12.5)],
  0: [j(a(3, 6.9, 3, 3.1, 0, 180), a(3, 3.1, 3, 3.1, 180, 360), p(6, 6.9))], 1: [p(0, 8, 2.3, 10, 2.3, 0)], 2: [j(a(3, 7, 2.9, 3, 165, -28), p(0, 0, 6, 0))],
  3: [j(a(2.8, 7.6, 2.6, 2.4, 155, -90), a(2.8, 2.6, 3, 2.6, 90, -155))], 4: [p(4.7, 0, 4.7, 10, 0, 2.9, 6.5, 2.9)], 5: [j(p(5.4, 10, 0.7, 10, 0.4, 5.3), a(2.8, 3.1, 3.1, 3.1, 128, -152))],
  6: [j(p(4.9, 10), a(5.4, 3.1, 5.4, 6.4, 112, 180), a(3, 3.1, 3, 3.1, 180, 540))], 7: [p(0, 10, 6, 10, 2, 0)], 8: [a(3, 7.6, 2.5, 2.4, -90, 270), a(3, 2.6, 3, 2.6, 90, 450)],
  9: [j(p(1.1, 0), a(0.6, 6.9, 5.4, 6.4, -68, 0), a(3, 6.9, 3, 3.1, 0, 360))],
  '.': [punto(0, 0)], ',': [p(0.4, 0.2, -0.3, -1.6)], '!': [p(0, 3.4, 0, 10), punto(0, 0)], '¡': [p(0, 0, 0, 6.6), punto(0, 10)],
  '?': [j(a(2.6, 7.4, 2.6, 2.6, 165, -50), p(2.6, 4.4, 2.6, 3.2)), punto(2.6, 0)], '¿': [j(a(2.6, 2.6, 2.6, 2.6, -15, -230), p(2.6, 5.6, 2.6, 6.8)), punto(2.6, 10)],
  '&': [j(p(6.8, 0, 1.6, 6.4), a(2.9, 8, 1.9, 2, 215, -40), p(1.2, 4.4), a(2.7, 2.4, 2.7, 2.4, 140, 320), p(6.6, 4.2))], '-': [p(0, 5, 3.4, 5)], '+': [p(0, 5, 5, 5), p(2.5, 2.5, 2.5, 7.5)], "'": [p(0, 8, 0.3, 10)], ':': [punto(0, 1.6), punto(0, 6.6)],
  '♥': [j(p(5, 0.2), p(1.1, 4.4), a(2.6, 6.9, 2.5, 2.7, 210, 20), a(7.4, 6.9, 2.5, 2.7, 160, -30), p(5, 0.2))], '★': [estrella],
  '☾': [j(a(4.6, 5, 4.6, 5, 62, 298), a(7.4, 5, 4.1, 4.5, 242, 118))], '⚡': [p(4.4, 10, 0, 4.4, 3, 4.4, 1.8, 0, 6.4, 5.8, 3.5, 5.8, 4.4, 10)],
  '✿': [...[90, 162, 234, 306, 18].map((g) => a(5 + 2.9 * Math.cos(g * RAD), 5 + 2.9 * Math.sin(g * RAD), 1.9, 1.9, g - 125, g + 125)), a(5, 5, 1.05, 1.05, 0, 360)],
  '♪': [a(1.7, 1.7, 1.7, 1.5, 0, 360), p(3.4, 1.7, 3.4, 10), j(p(3.4, 10), a(3.6, 6.2, 2.9, 2.4, 80, -10))],
  // el gato, de frente
  '🐱': [j(p(0.6, 5.2, 0.9, 10, 3.6, 8.1, 7, 8.1, 9.7, 10, 10, 5.2), a(5.3, 4.6, 4.7, 4.6, 8, -188), p(0.6, 5.2)), punto(3.4, 5), punto(7.2, 5), p(4.6, 3.2, 5.3, 2.5, 6, 3.2)],
}
/** Lo que se puede escribir. El lugar en la lista viaja en el código: lo nuevo se agrega al final. */
export const SIGNOS = [' ', ...'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789ÁÉÍÓÚÜ.,!¡?¿&-+\':♥★☾⚡✿♪', '🐱']
export const DIBUJITOS = ['♥', '★', '☾', '⚡', '✿', '♪', '🐱']
export const GRABADO = { letras: 24, puntos: 64, trazos: 8, altoMin: 10, altoMax: 64, veces: 12, filas: 6 }

/** Lo que alguien escribió, con los signos que hay: en mayúsculas y sin lo que no se puede grabar. */
export const paraGrabar = (t) => [...String(t ?? '').normalize('NFC').toLocaleUpperCase('es').replace(/\uFE0F/g, '').replace(/\s+/g, ' ')].map((c) => (SIGNOS.includes(c) ? c : SIGNOS.includes(c.normalize('NFD')[0]) ? c.normalize('NFD')[0] : '')).join('')

const ENTRE = 3.1 // de una letra a la otra
/** Los trazos de una palabra, en unidades de 10 de alto. */
export function palabra(texto) {
  const T = []
  let x = 0
  for (const c of texto) {
    if (c === ' ') {
      x += 3.6
      continue
    }
    const L = LETRAS[c]
    if (!L) continue
    let [x0, x1] = [Infinity, -Infinity]
    for (const t of L) for (const [q] of t) (x0 = Math.min(x0, q)), (x1 = Math.max(x1, q))
    for (const t of L) T.push(t.map(([q, y]) => [q - x0 + x, y]))
    x += x1 - x0 + ENTRE
  }
  return { trazos: T, ancho: Math.max(0, x - ENTRE) }
}
/** Un trazo hecho con el dedo pasa suave por sus puntos. */
function suaviza(t) {
  if (t.length < 3) return t
  const R = [t[0]]
  for (let i = 0; i < t.length - 1; i++) {
    const [p0, p1, p2, p3] = [t[Math.max(0, i - 1)], t[i], t[i + 1], t[Math.min(t.length - 1, i + 2)]]
    for (let k = 1; k <= 5; k++) {
      const q = k / 5
      R.push([0, 1].map((e) => 0.5 * (2 * p1[e] + (p2[e] - p0[e]) * q + (2 * p0[e] - 5 * p1[e] + 4 * p2[e] - p3[e]) * q * q + (3 * p1[e] - p0[e] - 3 * p2[e] + p3[e]) * q * q * q)))
    }
  }
  return R
}
/** De lo que se dibujó en la pantalla (trazos en pixeles, y hacia abajo) a pocos puntos en una caja de 127 × 63. null si no dice nada. */
export function desdeDedo(trazos) {
  let T = trazos.filter((t) => t.length).slice(0, GRABADO.trazos)
  const todos = T.flat()
  if (todos.length < 2) return null
  const [x0, x1] = [Math.min(...todos.map((q) => q[0])), Math.max(...todos.map((q) => q[0]))]
  const [y0, y1] = [Math.min(...todos.map((q) => q[1])), Math.max(...todos.map((q) => q[1]))]
  const lado = Math.max((x1 - x0) / 127, (y1 - y0) / 63)
  if (lado * 63 < 6) return null // un puntito
  T = T.map((t) => t.map(([x, y]) => [(x - x0) / lado, (y1 - y) / lado]))
  // se quitan los puntos que no cambian la línea, hasta que quepan en el código
  const quita = (t, e) => {
    if (t.length < 3) return t
    let [peor, k] = [0, 0]
    const [p, q] = [t[0], t.at(-1)]
    for (let i = 1; i < t.length - 1; i++) {
      const l = aSegmento(t[i][0], t[i][1], p, q)
      if (l > peor) (peor = l), (k = i)
    }
    return peor <= e ? [p, q] : [...quita(t.slice(0, k + 1), e).slice(0, -1), ...quita(t.slice(k), e)]
  }
  for (let e = 0.6; e < 20; e *= 1.25) {
    const R = T.map((t) => quita(t, e))
    if (R.reduce((s, t) => s + t.length, 0) <= GRABADO.puntos) return R.map((t) => t.map(([x, y]) => [Math.round(tope(x, 0, 127)), Math.round(tope(y, 0, 63))]))
  }
  return null
}
function aSegmento(x, y, p, q) {
  const [dx, dy] = [q[0] - p[0], q[1] - p[1]]
  const t = tope(((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1)
  return Math.hypot(x - p[0] - dx * t, y - p[1] - dy * t)
}

/** Lo que lleva grabado, dicho en una línea. Vacío si no lleva nada. */
export function diceGrabado(d) {
  const G = d?.grabado && grabadoDe(d)
  if (!G) return ''
  return `${d.grabado.dice ? `«${d.grabado.dice}»` : 'Un dibujo'} de ${(G.alto / 10).toLocaleString('es-MX', { maximumFractionDigits: 1 })} cm${G.veces * G.filas > 1 ? `, ${G.veces * G.filas} veces` : ''}`
}
/** Deja un grabado como se puede guardar, o null. */
export function saneaGrabado(g) {
  if (!g || typeof g !== 'object') return null
  const n = (v, si, a, b) => Math.round(tope(Number.isFinite(+v) && v !== null && v !== '' ? +v : si, a, b))
  const r = { alto: n(g.alto, 26, GRABADO.altoMin, GRABADO.altoMax), donde: Math.round(tope(Number.isFinite(+g.donde) ? +g.donde : 0.5, 0, 1) * 63) / 63, veces: n(g.veces, 1, 1, GRABADO.veces), filas: n(g.filas, 1, 1, GRABADO.filas) }
  if (typeof g.dice === 'string') {
    const dice = [...paraGrabar(g.dice).trim()].slice(0, GRABADO.letras).join('').trim()
    return dice ? { dice, ...r } : null
  }
  if (!Array.isArray(g.trazos)) return null
  let quedan = GRABADO.puntos
  const trazos = []
  for (const t of g.trazos.slice(0, GRABADO.trazos)) {
    if (!Array.isArray(t) || !quedan) continue
    const T = t.filter((q) => Array.isArray(q) && Number.isFinite(+q[0]) && Number.isFinite(+q[1])).slice(0, quedan).map(([x, y]) => [n(x, 0, 0, 127), n(y, 0, 0, 63)])
    if (!T.length) continue
    quedan -= T.length
    trazos.push(T)
  }
  return trazos.length ? { trazos, ...r } : null
}

// ── El mapa ──
const mapas = new Map()
const LEJOS = 6 // milímetros: más allá ya no importa cuánto
export const PIXEL = 0.5
/** A cuántos milímetros está cada lugar de la orilla del trazo: negativo adentro. En una cuadrícula de medio milímetro. */
function mapa(clave, trazos, ancho, sube, baja, medio) {
  const ya = mapas.get(clave)
  if (ya) return ya
  const W = Math.ceil((ancho + 2 * (medio + LEJOS)) / PIXEL) + 2
  const H = Math.ceil((sube - baja + 2 * (medio + LEJOS)) / PIXEL) + 2
  const datos = new Float32Array(W * H).fill(LEJOS)
  const [ox, oy] = [W / 2, H / 2]
  const cy = (sube + baja) / 2
  for (const t of trazos) for (let i = 0; i < Math.max(1, t.length - 1); i++) {
    const P = [(t[i][0] - ancho / 2) / PIXEL + ox, (t[i][1] - cy) / PIXEL + oy]
    const b = t[i + 1] || t[i]
    const Q = [(b[0] - ancho / 2) / PIXEL + ox, (b[1] - cy) / PIXEL + oy]
    const m = (medio + LEJOS) / PIXEL
    for (let y = Math.max(0, Math.floor(Math.min(P[1], Q[1]) - m)); y <= Math.min(H - 1, Math.ceil(Math.max(P[1], Q[1]) + m)); y++)
      for (let x = Math.max(0, Math.floor(Math.min(P[0], Q[0]) - m)); x <= Math.min(W - 1, Math.ceil(Math.max(P[0], Q[0]) + m)); x++) {
        const l = aSegmento(x + 0.5, y + 0.5, P, Q) * PIXEL - medio
        if (l < datos[y * W + x]) datos[y * W + x] = l
      }
  }
  const r = { W, H, datos, clave }
  mapas.set(clave, r)
  if (mapas.size > 16) mapas.delete(mapas.keys().next().value)
  return r
}

const listos = new WeakMap()
/** Cómo queda grabado en esta lámpara: su mapa, dónde va y cuánto sobresale. Si no cabe se encoge. null si no lleva nada. */
export function grabadoDe(d) {
  const g = d.grabado
  if (!g) return null
  const ya = listos.get(d)
  if (ya !== undefined) return ya
  const c = silueta(d, 200)
  // en unidades: lo ancho, y de dónde a dónde llega
  let { trazos, ancho } = g.dice ? palabra(g.dice) : { trazos: g.trazos.map(suaviza), ancho: 0 }
  let [x0, x1, baja, sube] = [Infinity, -Infinity, Infinity, -Infinity]
  for (const t of trazos) for (const [x, y] of t) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (baja = Math.min(baja, y)), (sube = Math.max(sube, y))
  if (!(x1 >= x0)) return listos.set(d, null), null
  if (!g.dice) ancho = x1 - x0
  const de = g.dice ? 10 : Math.max(8, sube - baja) // a qué le toca medir `alto`
  // cuánto mide la vuelta ahí donde va
  const s0 = tope(g.donde, 0, 1) * c.largo
  const k0 = Math.round(tope(s0 / c.largo, 0, 1) * 200)
  const h = (c.y[k0] - c.y0) / (c.y1 - c.y0 || 1)
  const pared = contornoMide(d, h)
  const vuelta = pared.mide * c.r[k0]
  const gordo = g.dice ? 0.075 : 0.05 // de medio trazo, según el alto
  const mide = (alto) => {
    const medio = tope(alto * gordo, 1.1, g.dice ? 5 : 2.4)
    return { k: alto / de, medio, ancho: (ancho * alto) / de + 2 * medio, alto: ((sube - baja) * alto) / de + 2 * medio }
  }
  let alto = g.alto
  let veces = g.veces
  let filas = g.filas
  const cabe = () => {
    const m = mide(alto)
    return m.ancho + 5 <= vuelta / veces && m.alto * filas + 5 * (filas - 1) <= c.largo - 8
  }
  while (!cabe() && alto > GRABADO.altoMin) alto = Math.max(GRABADO.altoMin, alto - 1)
  while (!cabe() && filas > 1) filas--
  while (!cabe() && veces > 1) veces--
  if (!cabe()) return listos.set(d, null), null
  const m = mide(alto)
  const paso = m.alto + 5
  const total = m.alto * filas + 5 * (filas - 1)
  const centro = tope(s0, total / 2 + 4, c.largo - total / 2 - 4)
  const M = mapa(`${g.dice ?? JSON.stringify(g.trazos)}|${alto}`, trazos.map((t) => t.map(([x, y]) => [(x - x0) * m.k, y * m.k])), (x1 - x0) * m.k, sube * m.k, baja * m.k, m.medio)
  const sale = tope((d.textura === 'lisa' ? 0 : d.relieve) + 0.7, 1.4, 2.6) // tantito más que las crestas de la textura
  const r = { ...M, alto, veces, filas, vuelta, centro, paso, sale, rampa: Math.max(2, sale * 1.15), ancho: m.ancho, medio: m.medio, k: m.k, trazos, x0, x1, sube, baja }
  /** Qué parte de la pared se lleva recorrida en esa vuelta. Así una letra mide lo mismo en un pico que en un hundido. */
  const lee = (T) => (u) => {
    const e = Math.floor(u)
    const q = (u - e) * 256
    const i = Math.min(255, Math.floor(q))
    return e + T[i] + (T[i + 1] - T[i]) * (q - i)
  }
  r.va = lee(pared.va)
  r.hacia = lee(pared.hacia) // en qué parte de la pared se cae viendo hacia ese rumbo. El frente es 0.25
  /** Al revés: en qué vuelta queda esa parte de la pared. */
  r.donde = (v) => {
    const e = Math.floor(v)
    let [a, b] = [0, 256]
    while (b - a > 1) {
      const m = (a + b) >> 1
      if (pared.va[m] <= v - e) a = m
      else b = m
    }
    return e + (a + (v - e - pared.va[a]) / (pared.va[b] - pared.va[a] || 1)) / 256
  }
  /** A cuántos milímetros de la orilla queda ese lugar. `u`: vuelta de la malla. `tuerce`: lo que giró ese renglón, en vueltas. `s`: milímetros de línea. */
  r.lejos = (u, tuerce, s) => {
    let y = s - centro
    if (Math.abs(y) > total / 2 + LEJOS) return LEJOS
    u = r.va(u) - r.hacia(0.25 + tuerce) // desde el frente
    if (filas > 1) {
      const q = tope(Math.floor(y / paso + filas / 2), 0, filas - 1)
      y -= (q - (filas - 1) / 2) * paso
      if (veces > 1) u += ((q % 2) * 0.5) / veces // salteados, como ladrillos
    }
    const x = u * veces
    const X = (-(x - Math.round(x)) * vuelta) / veces / PIXEL + M.W / 2 - 0.5
    const Y = y / PIXEL + M.H / 2 - 0.5
    if (X < 0 || Y < 0 || X >= M.W - 1 || Y >= M.H - 1) return LEJOS
    const [i, o] = [Math.floor(X), Math.floor(Y)]
    const [fx, fy] = [X - i, Y - o]
    const q = o * M.W + i
    return (M.datos[q] * (1 - fx) + M.datos[q + 1] * fx) * (1 - fy) + (M.datos[q + M.W] * (1 - fx) + M.datos[q + M.W + 1] * fx) * fy
  }
  // De frente queda la pared donde mejor se lee: en una con lados, el lomo y no el hundido. Se gira la lámpara entera, que es la misma
  r.acomoda = 0
  if (d.lados || d.planta) {
    const aqui = 0.25 + (d.giro / 360) * vueltaEn(d.vuelta, h)
    const media = tope(m.ancho / vuelta / 2, 0.01, 0.22)
    // cuánto de lo grabado alcanza a leer alguien parado de frente: lo que mira hacia él y no lo tapa otro pico. Y que en medio no se pierda una letra
    const seLee = (a) => {
      const [co, se] = [Math.cos(a * TAU), Math.sin(a * TAU)]
      const v = r.hacia(a)
      let [s, peor] = [0, 1]
      for (let q = -8; q <= 8; q++) {
        const i = ((Math.round(r.donde(v + (q / 8) * media) * 256) % 256) + 256) % 256
        let f = suave((pared.nx[i] * co + pared.nz[i] * se) / 0.5)
        const [lado, cerca] = [pared.Z[i] * co - pared.X[i] * se, pared.X[i] * co + pared.Z[i] * se]
        for (let k = 0; k < 256 && f; k += 2) if (Math.abs(pared.Z[k] * co - pared.X[k] * se - lado) < 0.02 && pared.X[k] * co + pared.Z[k] * se > cerca + 0.05) f = 0
        s += f
        if (Math.abs(q) < 6) peor = Math.min(peor, f)
      }
      return s / 17 + peor / 2
    }
    let mejor = seLee(aqui) + 0.02 // por una nadita no se gira
    for (let k = 1; k <= 40; k++) for (const x of [k / 80, -k / 80]) {
      const v = seLee(aqui + x)
      if (v > mejor + 0.004) (mejor = v), (r.acomoda = x)
    }
  }
  listos.set(d, r)
  return r
}
/** Dónde se lee mejor: la parte más parada y más ancha de la línea, de 0 a 1. */
export function mejorLugar(d, alto = 30) {
  const n = 80
  const c = silueta(d, n)
  const m = Math.max(1, Math.round((alto / 2 / c.largo) * n))
  let [mejor, donde] = [-1, 0.5]
  for (let j = m + 3; j < n - m - 2; j++) {
    let parada = 1
    for (let q = j - m; q <= j + m; q++) parada = Math.min(parada, Math.abs(c.nr[q]))
    const v = parada * parada * c.r[j] * (1 - 0.25 * Math.abs(j / n - 0.5))
    if (v > mejor) (mejor = v), (donde = j / n)
  }
  return donde
}
/** De esa distancia, cuánto del relieve le toca (0 a 1) y cuánta textura se queda. Alrededor de las letras va liso, para que se lean. */
export const sobresale = (G, l) => 1 - suave((l + G.rampa * 0.4) / G.rampa)
export const queda = (G, l) => suave((l - G.rampa * 0.6) / 2)

/** Los trazos ya puestos en la lámpara, para dibujarla a tinta: [[vuelta (0 a 1), milímetros de línea], …] */
export function trazosPuestos(d) {
  const G = grabadoDe(d)
  if (!G) return []
  const c = silueta(d, 200)
  const cy = (G.sube + G.baja) / 2
  const cx = (G.x1 + G.x0) / 2
  const R = []
  for (let q = 0; q < G.filas; q++) for (let v = 0; v < G.veces; v++) for (const t of G.trazos) R.push(t.map(([x, y]) => {
    const s = G.centro + (y - cy) * G.k + (q - (G.filas - 1) / 2) * G.paso
    const h = tope((c.y[Math.round(tope(s / c.largo, 0, 1) * 200)] - c.y0) / (c.y1 - c.y0 || 1), 0, 1)
    const u = G.hacia(0.25 + (d.giro / 360) * vueltaEn(d.vuelta, h) + G.acomoda) + v / G.veces - (G.veces > 1 ? ((q % 2) * 0.5) / G.veces : 0) - ((x - cx) * G.k) / G.vuelta
    return [((G.donde(u) % 1) + 1) % 1, s]
  }))
  return R
}
