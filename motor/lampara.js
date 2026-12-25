/* Lámpara · la forma
   Una lámpara es un objeto chico de números (el «diseño»). De ahí sale todo: lo que se ve, el código
   que viaja en el pedido, el archivo que se imprime y el dibujo de la lámina.
   Nada de motor/ toca la página ni usa librerías: corre igual en el navegador, en Node y en el servidor.
   Medidas en milímetros, ángulos en grados.

   {
     linea:    [[r, y, esquina], …]  la silueta, del pie a la boca. Puede regresar sobre sí misma
     planta:   [[x, y], …] | null    cómo se ve desde arriba. Sin ella, `lados` decide
     lados, marca, giro, pliegue     cuántos lados, qué tanto se notan (0 a 1), cuánto tuerce y si la boca queda redonda
     textura, densidad, relieve      la piel
     colores:  ['naranja', …]        de uno a cuatro, de abajo hacia arriba
     cortes:   [0.4, …]              a qué altura cambia cada color (0 a 1)
     mezcla:   false | true          en vez de franjas, un color se va volviendo el otro
     base
     vuelta                          cómo se reparte el giro: parejo, va y viene o en remolino
     baila, seLadea                  milímetros que se corre del centro: en S, o toda para un lado
     zona                            por dónde va la textura
     grabado                         una palabra o un dibujo en relieve (grabado.js)
   } */

import { grabadoDe, queda, saneaGrabado, sobresale, trazosPuestos } from './grabado.js'

export const TAU = Math.PI * 2
export const tope = (x, a, b) => Math.min(b, Math.max(a, x))
export const mezcla = (a, b, t) => a + (b - a) * t
/** El mayor de los dos, pero sin que se note dónde cambia uno por el otro. */
export const elMayor = (a, b, k = 2.5) => (a + b + Math.sqrt((a - b) ** 2 + 4 * k * k)) / 2
export const suave = (x) => ((x = tope(x, 0, 1)), x * x * (3 - 2 * x))
const paso = (x, p) => Math.round(x / p) * p
const limpio = (x) => Math.round(x * 1000) / 1000 + 0

/** Lo que aguanta la máquina y lo que pide la casa. El estudio lo cambia en Ajustes, no aquí. */
export const TOPES = {
  cama: 240, // de los 256 mm de la cama, dejando 8 libres por lado
  altoCama: 250,
  radioMax: 120,
  altoMin: 90,
  altoMax: 245,
  boquilla: 0.4,
  linea: 0.6, // ancho de la línea que tira la boquilla
  capas: [0.24, 0.2, 0.16, 0.12, 0.1, 0.08],
  encima: 0.5, // cuánto de una línea debe descansar en la de abajo
  pared: 1.2, // dos líneas, para lo que lleva piso o se arma en piezas
  piezasMax: 8,
}

export const TEXTURAS = ['lisa', 'costilla', 'gajo', 'tejida', 'olas', 'panal', 'rombo', 'escama', 'bolita', 'espiga'] // el lugar viaja en el código: las nuevas, al final
export const VUELTAS = ['pareja', 'vaiven', 'remolino']
export const ZONAS = ['toda', 'abajo', 'medio', 'arriba', 'orillas']
export const BAILA_MAX = 28
export const BASES = ['disco', 'cilindro', 'patas', 'bloque', 'cono']
export const ALTO_BASE = { disco: 5, cilindro: 50, patas: 58, bloque: 50, cono: 100 }
export const MARCA_MAX = 0.31 // con marca 1, el radio sube y baja 31 %

// `luz` y `orilla` se midieron en las fotos del estudio con la lámpara prendida; púrpura y blanco van
// aproximados. El lugar en la lista viaja en el código: los colores nuevos se agregan al final.
export const COLORES = [
  { id: 'purpura', nombre: 'Púrpura', plastico: '#8a6796', luz: '#d99aa6', orilla: '#6a3052' },
  { id: 'rosa', nombre: 'Rosa', plastico: '#d29a98', luz: '#f0ab86', orilla: '#8c4142' },
  { id: 'gris', nombre: 'Gris', plastico: '#9a948a', luz: '#e6b566', orilla: '#6e4519' },
  { id: 'azul', nombre: 'Azul', plastico: '#8fa3b8', luz: '#c9ccd0', orilla: '#566a86' },
  { id: 'naranja', nombre: 'Naranja', plastico: '#ea6a2c', luz: '#ff6414', orilla: '#a51a02' },
  { id: 'blanco', nombre: 'Blanco', plastico: '#ece4d2', luz: '#fbe0b0', orilla: '#ab7c49' },
]
/** Los topes de la impresora que tenga el estudio, desde sus Ajustes. Lo que falte o no tenga sentido se queda como está. */
export function ponTopes(t) {
  const n = (v, a, b) => (Number.isFinite(+v) && v !== null && v !== '' ? tope(+v, a, b) : null)
  const cama = n(t?.cama, 120, 500)
  const alto = n(t?.alto_max, 120, 500)
  const cuelga = n(t?.cuelga, 25, 75) // qué tanto de una línea puede quedar en el aire: lo dice la pieza de prueba
  if (cama) Object.assign(TOPES, { cama, radioMax: cama / 2 })
  if (alto) Object.assign(TOPES, { altoCama: alto + 5, altoMax: alto })
  if (cuelga) TOPES.encima = 1 - cuelga / 100
}
/** Los colores que agregó el estudio, con su número: el código de una lámpara los guarda por número. */
export function agregaColores(lista) {
  for (const c of [...lista].sort((x, y) => x.numero - y.numero)) if (c.numero === COLORES.length && !COLORES.some((k) => k.id === c.id)) COLORES.push({ id: c.id, nombre: c.nombre, plastico: c.plastico, luz: c.luz, orilla: c.orilla })
}
export const colorDe = (id) => COLORES.find((c) => c.id === id) || COLORES[4]

// ── La silueta ──────────────────────────────────────────────────────────────────────────────
const curvas = new WeakMap()

/** La línea ya hecha curva, como una lista fina de puntos. Pasa por todos los de `linea`; en las
    esquinas dobla de golpe y en los demás, suave. */
function curva(linea) {
  const lista = curvas.get(linea)
  if (lista) return lista
  const n = linea.length
  const P = [[linea[0][0], linea[0][1]]]
  const esquinas = []
  const refleja = (a, b) => [2 * a[0] - b[0], 2 * a[1] - b[1]]
  for (let i = 0; i < n - 1; i++) {
    const p1 = linea[i]
    const p2 = linea[i + 1]
    const p0 = i > 0 && !p1[2] ? linea[i - 1] : refleja(p1, p2)
    const p3 = i + 2 < n && !p2[2] ? linea[i + 2] : refleja(p2, p1)
    // Catmull-Rom centrípeta: no se pasa de largo ni hace rizos cuando los puntos vienen disparejos.
    const t1 = Math.sqrt(Math.hypot(p1[0] - p0[0], p1[1] - p0[1])) || 1e-3
    const t2 = t1 + (Math.sqrt(Math.hypot(p2[0] - p1[0], p2[1] - p1[1])) || 1e-3)
    const t3 = t2 + (Math.sqrt(Math.hypot(p3[0] - p2[0], p3[1] - p2[1])) || 1e-3)
    const trozos = Math.max(4, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 1.5))
    for (let k = 1; k <= trozos; k++) {
      const t = t1 + ((t2 - t1) * k) / trozos
      const q = [0, 0]
      for (let e = 0; e < 2; e++) {
        const a1 = (p0[e] * (t1 - t) + p1[e] * t) / t1
        const a2 = (p1[e] * (t2 - t) + p2[e] * (t - t1)) / (t2 - t1)
        const a3 = (p2[e] * (t3 - t) + p3[e] * (t - t2)) / (t3 - t2)
        const b1 = (a1 * (t2 - t) + a2 * t) / t2
        const b2 = (a2 * (t3 - t) + a3 * (t - t1)) / (t3 - t1)
        q[e] = (b1 * (t2 - t) + b2 * (t - t1)) / (t2 - t1)
      }
      P.push(q)
    }
    if (p2[2] && i + 2 < n) esquinas.push(P.length - 1)
  }
  const s = [0]
  let y0 = Infinity
  let y1 = -Infinity
  P.forEach((p, i) => {
    if (i) s.push(s[i - 1] + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]))
    if (p[1] < y0) y0 = p[1]
    if (p[1] > y1) y1 = p[1]
  })
  const c = { P, s, largo: s[s.length - 1], y0, y1, esquinas }
  curvas.set(linea, c)
  return c
}

/** Lo que mide la pantalla de alto, sin la base. */
export const altoDe = (d) => {
  const c = curva(d.linea)
  return c.y1 - c.y0
}
export const largoDe = (d) => curva(d.linea).largo

const muestras = new WeakMap()
/** `n + 1` puntos a la misma distancia uno de otro, con su normal hacia afuera. Las esquinas no se pierden. */
export function silueta(d, n) {
  let guardadas = muestras.get(d.linea)
  if (!guardadas) muestras.set(d.linea, (guardadas = new Map()))
  if (guardadas.has(n)) return guardadas.get(n)
  const c = curva(d.linea)
  const S = new Float64Array(n + 1)
  for (let j = 0; j <= n; j++) S[j] = (j / n) * c.largo
  for (const e of c.esquinas) {
    const j = Math.round((c.s[e] / c.largo) * n)
    if (j > 0 && j < n) S[j] = c.s[e]
  }
  const r = new Float64Array(n + 1)
  const y = new Float64Array(n + 1)
  let i = 1
  for (let j = 0; j <= n; j++) {
    while (i < c.s.length - 1 && c.s[i] < S[j]) i++
    const t = tope((S[j] - c.s[i - 1]) / (c.s[i] - c.s[i - 1] || 1), 0, 1)
    r[j] = mezcla(c.P[i - 1][0], c.P[i][0], t)
    y[j] = mezcla(c.P[i - 1][1], c.P[i][1], t)
  }
  const nr = new Float64Array(n + 1)
  const ny = new Float64Array(n + 1)
  for (let j = 0; j <= n; j++) {
    const a = Math.max(0, j - 1)
    const b = Math.min(n, j + 1)
    const tr = r[b] - r[a]
    const ty = y[b] - y[a]
    const l = Math.hypot(tr, ty) || 1
    nr[j] = ty / l // a la derecha de la línea cuando sube: hacia afuera
    ny[j] = -tr / l
  }
  const m = { r, y, nr, ny, s: S, y0: c.y0, y1: c.y1, largo: c.largo }
  if (guardadas.size > 6) guardadas.clear()
  guardadas.set(n, m)
  return m
}

// ── La planta: cómo se ve desde arriba ──────────────────────────────────────────────────────
const plantas = new WeakMap()
/** La planta dibujada, repartida en `n` puntos parejos, suave entre uno y otro. */
function plantaEn(planta, n) {
  let guardadas = plantas.get(planta)
  if (!guardadas) plantas.set(planta, (guardadas = new Map()))
  if (guardadas.has(n)) return guardadas.get(n)
  const m = planta.length
  const fina = []
  for (let i = 0; i < m; i++) {
    const [p0, p1, p2, p3] = [planta[(i + m - 1) % m], planta[i], planta[(i + 1) % m], planta[(i + 2) % m]]
    for (let k = 0; k < 12; k++) {
      const t = k / 12
      fina.push([0, 1].map((e) => 0.5 * (2 * p1[e] + (p2[e] - p0[e]) * t + (2 * p0[e] - 5 * p1[e] + 4 * p2[e] - p3[e]) * t * t + (3 * p1[e] - p0[e] - 3 * p2[e] + p3[e]) * t * t * t)))
    }
  }
  const s = [0]
  for (let i = 1; i <= fina.length; i++) s.push(s[i - 1] + Math.hypot(fina[i % fina.length][0] - fina[i - 1][0], fina[i % fina.length][1] - fina[i - 1][1]))
  const total = s[s.length - 1]
  const x = new Float64Array(n)
  const y = new Float64Array(n)
  let i = 1
  for (let j = 0; j < n; j++) {
    const q = (j / n) * total
    while (i < s.length - 1 && s[i] < q) i++
    const t = (q - s[i - 1]) / (s[i] - s[i - 1] || 1)
    x[j] = mezcla(fina[i - 1][0], fina[i % fina.length][0], t)
    y[j] = mezcla(fina[i - 1][1], fina[i % fina.length][1], t)
  }
  const r = { x, y }
  guardadas.set(n, r)
  return r
}

/** Cuánto se marcan los lados a la altura h (0 a 1): con pliegue 1, el pie y la boca quedan redondos. */
export const marcaEn = (d, h) => 1 - d.pliegue * (1 - Math.sin(Math.PI * tope(h, 0, 1)))

/** El contorno de radio 1 en `n` puntos, a la altura h. Escribe en `X` y `Z`. */
function contorno(d, n, h, X, Z) {
  const m = d.marca * marcaEn(d, h)
  if (d.planta) {
    const p = plantaEn(d.planta, n)
    for (let i = 0; i < n; i++) {
      const u = (i / n) * TAU
      X[i] = mezcla(Math.cos(u), p.x[i], m)
      Z[i] = mezcla(Math.sin(u), p.y[i], m)
    }
    return
  }
  const onda = d.lados ? m * MARCA_MAX : 0
  for (let i = 0; i < n; i++) {
    const u = (i / n) * TAU
    const k = 1 + onda * Math.cos(d.lados * u)
    X[i] = k * Math.cos(u)
    Z[i] = k * Math.sin(u)
  }
}

/** Lo que mide la vuelta completa a esa altura, con radio 1, y qué parte de ella se lleva recorrida en cada una de sus `n` rayitas: en una
    lámpara con lados, un pico tiene más pared que un hundido aunque los dos ocupen el mismo ángulo. */
export function contornoMide(d, h, n = 256) {
  const [X, Z] = [new Float64Array(n), new Float64Array(n)]
  contorno(d, n, h, X, Z)
  const va = new Float64Array(n + 1)
  for (let i = 0; i < n; i++) va[i + 1] = va[i] + Math.hypot(X[(i + 1) % n] - X[i], Z[(i + 1) % n] - Z[i])
  const mide = va[n]
  for (let i = 0; i <= n; i++) va[i] /= mide
  // y al revés: hacia cada rumbo, en qué parte de la pared se cae. En una planta dibujada la vuelta no empieza donde el compás
  const rumbo = new Float64Array(n + 1)
  for (let i = 0; i <= n; i++) {
    const a = Math.atan2(Z[i % n], X[i % n]) / TAU
    rumbo[i] = i ? a + Math.round(rumbo[i - 1] - a) : a
  }
  const hacia = new Float64Array(n + 1)
  for (let k = 0; k <= n; k++) {
    let [lejos, v] = [-1, k / n]
    for (let i = 0; i < n; i++) {
      const [a, b] = [rumbo[i], rumbo[i + 1]]
      if (b <= a) continue // ahí la planta se regresa: cuenta la pared de más afuera
      const e = Math.ceil(a - k / n)
      const t = (k / n + e - a) / (b - a)
      const l = Math.hypot(X[i], Z[i])
      if (t >= 0 && t < 1 && l > lejos) (lejos = l), (v = va[i] + (va[i + 1] - va[i]) * t)
    }
    hacia[k] = k ? v + Math.round(hacia[k - 1] - v) : v
  }
  // y hacia dónde mira la pared en cada rayita
  const [nx, nz] = [new Float64Array(n), new Float64Array(n)]
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i + 1) % n, (i + n - 1) % n]
    const [x, z] = [Z[a] - Z[b], X[b] - X[a]]
    const l = Math.hypot(x, z) || 1
    ;(nx[i] = x / l), (nz[i] = z / l)
  }
  return { mide, va, hacia, nx, nz, X, Z }
}

/** Qué parte del giro lleva a esa altura (0 a 1). El vaivén se tuerce hasta la mitad y se regresa; el remolino se guarda lo más para arriba. */
export const vueltaEn = (tipo, h) => (tipo === 'vaiven' ? Math.sin(Math.PI * h) ** 2 : tipo === 'remolino' ? h ** 2.2 : h)
/** Cuánto se corre del centro a esa altura, en mm hacia la derecha. El pie siempre queda sobre su base. */
export const bailaEn = (d, h) => (d.baila ? d.baila * (d.seLadea ? (1 - Math.cos(Math.PI * h)) / 2 : Math.sin(TAU * h) * suave(h / 0.16)) : 0)
/** Cuánta textura le toca a esa parte de la línea (0 a 1). */
export function zonaEn(zona, v) {
  if (zona === 'abajo') return 1 - suave((v - 0.24) / 0.44)
  if (zona === 'arriba') return suave((v - 0.32) / 0.44)
  const medio = suave((v - 0.08) / 0.3) * (1 - suave((v - 0.62) / 0.3))
  return zona === 'medio' ? medio : zona === 'orillas' ? 1 - medio : 1
}

/** Lo más lejos y lo más cerca que llega el contorno de su centro, con radio 1. */
export function alcance(d, h = null) {
  const n = 180
  const X = new Float64Array(n)
  const Z = new Float64Array(n)
  let min = Infinity
  let max = 0
  for (const q of h === null ? [0.5, 0, 1] : [h]) {
    contorno(d, n, q, X, Z)
    for (let i = 0; i < n; i++) {
      const l = Math.hypot(X[i], Z[i])
      if (l < min) min = l
      if (l > max) max = l
    }
  }
  return { min, max }
}

// ── La piel ─────────────────────────────────────────────────────────────────────────────────
/** Lo grabado y las texturas con orillas piden más detalle que unas costillas: cada cuántos milímetros hay que medir la pared. 0: con lo de siempre alcanza. */
export const detalle = (d) => (grabadoDe(d) ? 0.6 : ['escama', 'bolita', 'espiga'].includes(d.textura) ? 0.8 : 0)
/** Cuántas caben alrededor de las que se repiten en cuadros, y cuánto mide cada una en una lámpara de radio 65. */
export const cuantas = (d) => Math.max(3, Math.round(d.densidad / (d.textura === 'espiga' ? 5 : 3)))
/** Escamas con la punta hacia arriba, como de alcachofa: cada una sale poco a poco y se mete en su orilla sin dejar nada en el aire. */
function escama(x, y, orilla) {
  const r = Math.floor(y)
  const punta = (q) => {
    const c = x + (q & 1 ? 0.5 : 0)
    const e = 2 * (c - Math.floor(c)) - 1
    return q + 1 - 0.82 * (1 - Math.sqrt(1 - 0.97 * e * e))
  }
  let antes = punta(r - 1)
  for (let q = r; q < r + 3; q++) {
    const t = punta(q)
    if (y < t) return mezcla(1, 1 - 0.78 * tope(t - y, 0, 1.2) / 1.2, suave((y - antes) / orilla))
    antes = t
  }
  return 0
}
/** Cuánto sobresale la textura (0 a 1). `u`: vuelta (0 a 1). `s`: milímetros recorridos por la línea.
    `fila`: el renglón en que va, si la malla ya los trae de a uno por línea tejida. */
export function piel(d, u, s, fila = null) {
  const a = d.densidad * u * TAU
  const k = d.densidad / 200 // para que el dibujo quede tan alto como ancho en una lámpara de radio 65
  switch (d.textura) {
    case 'costilla':
      return 0.5 + 0.5 * Math.cos(a)
    case 'gajo':
      return Math.abs(Math.sin(a / 2))
    case 'tejida':
      return 0.5 + 0.5 * Math.cos(a) * (fila === null ? Math.cos((s * Math.PI) / 1.6) : fila % 2 ? -1 : 1)
    case 'olas':
      return 0.5 + 0.5 * Math.cos(a + 2.2 * Math.sin(s * 0.16))
    case 'panal':
      return 0.36 + (Math.cos(a / 2) * Math.cos(s * k * 1.73 * 1.55) * 2 + Math.cos(s * k * 3.1)) * 0.213
    case 'rombo':
      return Math.max(Math.abs(Math.sin(a / 4 + s * k * 0.8)), Math.abs(Math.sin(a / 4 - s * k * 0.8)))
    case 'escama': {
      const n = cuantas(d)
      const alto = 240 / n
      return escama(u * n, s / alto, Math.max(1.6, d.relieve * 1.2) / alto)
    }
    case 'bolita': {
      const n = cuantas(d)
      const y = (s * n) / 354
      const r = Math.floor(y)
      const x = u * n + (r & 1 ? 0.5 : 0)
      return suave(1 - Math.hypot(x - Math.floor(x) - 0.5, (y - r - 0.5) * 0.866) / 0.42)
    }
    case 'espiga': {
      const n = cuantas(d)
      const x = u * n
      const alto = 150 / n
      return 0.5 + 0.5 * Math.min(1, (0.28 * alto) / Math.max(0.1, d.relieve)) * Math.cos(TAU * (s / alto - 0.8 * Math.abs(2 * (x - Math.floor(x)) - 1)))
    }
    default:
      return 0
  }
}

const MOVIDA = 1.7 // milímetros que la pared se puede correr por cada milímetro que sube: más, y la línea queda en el aire
const cuantaTextura = new WeakMap()
/** Cuánta textura lleva cada renglón, de 0 a 1: la zona que se escogió, y menos donde iría tan empinada que no se podría imprimir.
    Pasa con muchas costillas, muy hondas y con mucho giro. Lo usan la malla y el shader, para que se vea como va a salir. */
export function texturaEn(d, nv) {
  let guardadas = cuantaTextura.get(d)
  if (!guardadas) cuantaTextura.set(d, (guardadas = new Map()))
  if (guardadas.has(nv)) return guardadas.get(nv)
  const T = new Float64Array(nv + 1).fill(1)
  if (d.textura !== 'lisa' && d.relieve > 0) {
    const c = silueta(d, nv)
    const alto = c.y1 - c.y0 || 1
    const g = d.giro / 360
    const tuerce = (j) => g * vueltaEn(d.vuelta, (c.y[j] - c.y0) / alto)
    const f = new Float64Array(nv + 1)
    for (let j = 0; j <= nv; j++) {
      const [a, b] = [Math.max(0, j - 1), Math.min(nv, j + 1)]
      const du = ((tuerce(b) - tuerce(a)) / (c.s[b] - c.s[a] || 1)) * 0.4
      let mueve = 0
      for (let q = 0; q < 24; q++) {
        const u = ((q / 24) * 5) / d.densidad
        mueve = Math.max(mueve, Math.abs(piel(d, u + du, c.s[j] + 0.4) - piel(d, u, c.s[j])))
      }
      f[j] = Math.min(1, MOVIDA / Math.max(1e-6, (mueve / 0.4) * d.relieve))
    }
    for (let j = 0; j <= nv; j++) {
      let [s, n] = [0, 0]
      for (let q = Math.max(0, j - 4); q <= Math.min(nv, j + 4); q++) (s += Math.min(f[q], f[j])), n++
      T[j] = (s / n) * zonaEn(d.zona, c.s[j] / c.largo)
    }
  }
  guardadas.set(nv, T)
  return T
}

/** Qué tanto va parada la pared, de 0 (acostada) a 1. `nr` es lo que su normal mira hacia afuera. Parada, dos paredes miden siempre lo mismo
    de ancho en cada capa: justo dos líneas, sin rendijas que rellenar. Acostada, lo que importa es su grueso de verdad. */
export const loParada = (nr) => suave((Math.abs(nr) - 0.3) / 0.25)

/** La malla: anillos de `nu` puntos, del pie a la boca. x y z acostados, y hacia arriba, el pie en 0.
    `relieve` le pone la textura de verdad; sin él queda lisa y la textura la pinta el shader. */
export function superficie(d, { nu = 168, nv = 160, relieve = false, cierra = false, desde = 0, hasta = 1, hunde = 0, plano = false } = {}) {
  const c = silueta(d, nv)
  const alto = c.y1 - c.y0 || 1
  const j0 = Math.round(desde * nv)
  const j1 = Math.round(hasta * nv)
  const f = cierra ? nu + 1 : nu
  const pos = new Float32Array(f * (j1 - j0 + 1) * 3)
  const X = new Float64Array(nu)
  const Z = new Float64Array(nu)
  const g = (d.giro * Math.PI) / 180
  const piel_ = relieve && d.textura !== 'lisa' && d.relieve > 0
  const grabado = grabadoDe(d)
  const acomoda = (grabado?.acomoda || 0) * TAU // lo que se gira entera para que lo grabado quede de frente
  const G = relieve ? grabado : null
  const T = piel_ ? texturaEn(d, nv) : null
  const tejido = c.largo / nv > 1.3 // un renglón de la malla por cada línea tejida
  for (let j = j0; j <= j1; j++) {
    const h = (c.y[j] - c.y0) / alto
    contorno(d, nu, h, X, Z)
    const tuerce = g * vueltaEn(d.vuelta, h) + acomoda
    const co = Math.cos(tuerce)
    const se = Math.sin(tuerce)
    const corre = bailaEn(d, h)
    const toca = piel_ ? d.relieve * T[j] : 0
    const parada = suave((Math.abs(c.nr[j]) - 0.18) / 0.35) // donde la pared va acostada, la piel se alisa
    const par = loParada(c.nr[j])
    const mete = hunde * (par + (1 - par) * (plano ? 1 / Math.max(0.3, Math.abs(c.nr[j])) : Math.abs(c.nr[j])))
    for (let i = 0; i < f; i++) {
      const q = i % nu
      let x = c.r[j] * X[q]
      let z = c.r[j] * Z[q]
      if (piel_ || hunde || G) {
        const a = (q + 1) % nu
        const b = (q + nu - 1) % nu
        let nx = Z[a] - Z[b]
        let nz = X[b] - X[a]
        const l = Math.hypot(nx, nz) || 1
        nx /= l
        nz /= l
        const lado = Math.sign(c.nr[j] || 1)
        // `plano` mide el grueso acostado en vez de derecho a la pared: así las orillas asientan parejo
        let sale = toca ? piel(d, q / nu, c.s[j], tejido ? j : null) * toca : 0
        if (G) {
          const l = G.lejos(q / nu, tuerce / TAU, c.s[j])
          sale = sale * queda(G, l) + G.sale * sobresale(G, l)
        }
        const fuera = (sale * parada - mete) * lado
        x += nx * fuera
        z += nz * fuera
      }
      const k = ((j - j0) * f + i) * 3
      pos[k] = x * co + z * se + corre
      pos[k + 1] = c.y[j] - c.y0 - (plano ? 0 : hunde * (1 - par) * c.ny[j])
      pos[k + 2] = z * co - x * se
    }
  }
  return { pos, filas: j1 - j0 + 1, columnas: f, silueta: c, alto }
}

// ── Color ───────────────────────────────────────────────────────────────────────────────────
/** Las franjas de abajo hacia arriba: [{ desde, hasta, color }] con alturas de 0 a 1. */
export function franjas(d) {
  const C = d.colores
  if (C.length === 1) return [{ desde: 0, hasta: 1, color: C[0] }]
  if (!d.mezcla) {
    const t = [0, ...d.cortes, 1]
    return C.map((color, i) => ({ desde: t[i], hasta: t[i + 1], color }))
  }
  // Un color se va volviendo el otro: franjas delgadas que se van repartiendo. Prendidas, la luz las junta.
  const tramos = C.length - 1
  const vueltas = Math.max(3, Math.round(9 / tramos))
  const lista = []
  for (let t = 0; t < tramos; t++) {
    const a = t / tramos
    const alto = 1 / tramos / vueltas
    for (let k = 0; k < vueltas; k++) {
      const parte = (k + 0.5) / vueltas
      const y = a + k * alto
      lista.push({ desde: y, hasta: y + alto * (1 - parte), color: C[t] }, { desde: y + alto * (1 - parte), hasta: y + alto, color: C[t + 1] })
    }
  }
  const juntas = []
  for (const f of lista) {
    const u = juntas[juntas.length - 1]
    if (u && u.color === f.color) u.hasta = f.hasta
    else juntas.push({ ...f })
  }
  juntas[juntas.length - 1].hasta = 1
  return juntas
}
export const cambiosDeColor = (d) => franjas(d).length - 1

// ── La base ─────────────────────────────────────────────────────────────────────────────────
/** El radio de la base: el del pie de la pantalla, sin bajar de lo que la mantiene parada. */
export function radioBase(d) {
  const c = silueta(d, 160)
  const a = alcance(d, 0)
  const pie = c.r[0] * (0.35 * a.min + 0.65 * a.max)
  let ancho = 0
  for (const r of c.r) if (r > ancho) ancho = r
  const minimo = Math.max(44, ancho * 0.5)
  return tope(pie, minimo, 104)
}
/** El hoyo por donde la pantalla se agarra de la base, en radio. El socket pasa por los dos y su rosca los aprieta.
    Si el pie es más angosto que un socket, el hoyo es para un niple de los que venden en cualquier ferretería. */
export const hoyoDe = (d) => (silueta(d, 160).r[0] * alcance(d, 0).min > 26 ? 20 : 5.5)
/** El poste que sube de la base al pie de la pantalla cuando la línea empieza en el aire. */
export const cuelloDe = (d) => {
  const c = silueta(d, 160)
  const y = c.y[0] - c.y0
  return y > 3 ? y : 0
}

// ── Que siempre sea una lámpara ─────────────────────────────────────────────────────────────
/** Recibe lo que sea y regresa un diseño completo. No corrige la forma: solo la mete en el cuarto. */
export function sanea(x = {}, T = TOPES) {
  if (x.perfil && !x.linea) x = desdeVieja(x)
  const numero = (v, si) => (Number.isFinite(+v) && v !== null && v !== '' ? +v : si)
  const d = {
    lados: Math.round(tope(numero(x.lados, 0), 0, 12)),
    marca: limpio(tope(paso(numero(x.marca, 0.35), 0.01), 0, 1)),
    giro: tope(paso(numero(x.giro, 0), 3), -180, 180) + 0,
    pliegue: limpio(tope(paso(numero(x.pliegue, 0), 1 / 15), 0, 1)),
    textura: TEXTURAS.includes(x.textura) ? x.textura : 'costilla',
    densidad: Math.round(tope(numero(x.densidad, 72), 8, 120)),
    relieve: limpio(tope(paso(numero(x.relieve, 1.2), 0.15), 0, 4.5)),
    base: BASES.includes(x.base) ? x.base : 'cilindro',
  }
  if (d.lados < 3) d.lados = 0
  d.vuelta = VUELTAS.includes(x.vuelta) ? x.vuelta : 'pareja'
  d.baila = Math.round(tope(numero(x.baila, 0), -BAILA_MAX, BAILA_MAX)) + 0
  d.seLadea = !!d.baila && !!x.seLadea
  d.zona = ZONAS.includes(x.zona) ? x.zona : 'toda'
  d.grabado = saneaGrabado(x.grabado)
  // el dibujo da la vuelta completa: hay texturas que se repiten cada dos o cada cuatro líneas
  if (d.textura === 'panal') d.densidad = Math.max(8, paso(d.densidad, 2))
  if (d.textura === 'rombo') d.densidad = Math.max(8, paso(d.densidad, 2))
  const nombres = (Array.isArray(x.colores) ? x.colores : [x.color]).filter((c) => COLORES.some((k) => k.id === c)).slice(0, 4)
  d.colores = nombres.length ? nombres : ['naranja']
  const n = d.colores.length
  const cortes = Array.isArray(x.cortes) ? x.cortes.map((c) => numero(c, NaN)).filter(Number.isFinite) : []
  d.cortes = n === 1 ? [] : cortes.length === n - 1 ? cortes.map((c) => limpio(tope(paso(c, 0.01), 0.03, 0.97))).sort((a, b) => a - b) : Array.from({ length: n - 1 }, (_, i) => limpio(paso((i + 1) / n, 0.01)))
  d.mezcla = n > 1 && !!x.mezcla
  d.planta = saneaPlanta(x.planta)
  if (d.planta) d.lados = 0

  let L = (Array.isArray(x.linea) ? x.linea : [])
    .filter((p) => Array.isArray(p) && Number.isFinite(+p[0]) && Number.isFinite(+p[1]))
    .slice(0, 63)
    .map((p) => [Math.max(0.5, Math.abs(+p[0])), +p[1], p[2] ? 1 : 0])
  if (L.length < 2) L = [[60, 0, 0], [78, 60, 0], [70, 130, 0], [58, 180, 0]]
  let y0 = Infinity
  let y1 = -Infinity
  let ancho = 1
  for (const [r, y] of L) {
    y0 = Math.min(y0, y)
    y1 = Math.max(y1, y)
    ancho = Math.max(ancho, r)
  }
  // Si no cabe en la cama o quedó chiquita, crece o se encoge entera: la proporción es de quien la dibujó.
  const lejos = alcance(d).max * ancho + d.relieve + Math.abs(d.baila)
  let k = 1
  const alto = Math.max(1, y1 - y0)
  // (con medio milímetro de gracia: lo que ya quedó a la medida no se vuelve a escalar)
  if (alto < T.altoMin - 0.5) k = T.altoMin / alto
  if (alto * k > T.altoMax + 0.5) k = T.altoMax / alto
  const baila = Math.abs(d.baila)
  if (baila && (lejos - baila) * k + baila > T.radioMax + 0.8) k = (T.radioMax - baila) / (lejos - baila) // lo que baila no se encoge con ella
  else if (!baila && lejos * k > T.radioMax + 0.8) k = T.radioMax / lejos
  const medio = (v) => Math.round(v * 2) / 2
  d.linea = L.map(([r, y, e]) => [Math.max(0.5, medio(r * k)), medio((y - y0) * k), e])
  // dos puntos seguidos en el mismo lugar no dicen nada
  d.linea = d.linea.filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) >= 0.5)
  if (d.linea.length < 2) return sanea({ ...x, linea: null, perfil: null }, T)
  return d
}

/** Una planta con radio medio 1, centrada donde mejor cabe el foco. */
function saneaPlanta(p) {
  if (!Array.isArray(p) || p.length < 6) return null
  const q = p.slice(0, 63).map((v) => (Array.isArray(v) ? [+v[0], +v[1]] : [NaN, NaN]))
  if (q.some((v) => !Number.isFinite(v[0]) || !Number.isFinite(v[1]))) return null
  const m = q.reduce((s, v) => s + Math.hypot(v[0], v[1]), 0) / q.length
  if (!(m > 0.05)) return null
  const k = Math.abs(m - 1) < 0.03 ? 1 : 1 / m
  return q.map((v) => v.map((c) => limpio(tope(Math.round(c * k * 50) / 50, -2.54, 2.54))))
}

/** Los diseños de antes guardaban 16 radios a la misma altura uno de otro. */
export function desdeVieja(x) {
  const alto = Number.isFinite(+x.alto) ? +x.alto : 180
  const p = Array.isArray(x.perfil) ? x.perfil : []
  const linea = p.length > 1 ? p.map((r, i) => [Number.isFinite(+r) ? +r : 70, (i / (p.length - 1)) * alto, 0]) : null
  return { ...x, perfil: undefined, linea, marca: x.marca ?? (Number.isFinite(+x.onda) ? +x.onda / MARCA_MAX : undefined), colores: x.colores || [x.color] }
}

/** Cambia el alto sin tocar lo ancho. */
export const conAlto = (d, alto) => {
  const k = alto / altoDe(d)
  return { ...d, linea: d.linea.map(([r, y, e]) => [r, y * k, e]) }
}

/** Lo que mide armada, con su base. `ancho` es el círculo donde cabe aunque le des la vuelta, y `frente` lo que mide de orilla a orilla vista de
    frente: en una de tres picos no es lo mismo. A la gente se le dice el frente. */
export function medidas(d) {
  const { pos } = superficie(d, { nu: 72, nv: 80 })
  let ancho = 0
  let [a, b] = [Infinity, -Infinity]
  for (let i = 0; i < pos.length; i += 3) (a = Math.min(a, pos[i])), (b = Math.max(b, pos[i]))
  if (d.baila) { // ya no es pareja de los dos lados: se mide de orilla a orilla
    for (let i = 0; i < pos.length; i += 3) ancho = Math.max(ancho, Math.abs(pos[i + 2]))
    ancho = Math.max(ancho, (b - a) / 2)
  } else for (let i = 0; i < pos.length; i += 3) ancho = Math.max(ancho, Math.hypot(pos[i], pos[i + 2]))
  const pantalla = altoDe(d)
  const base = radioBase(d)
  return { ancho: 2 * Math.max(ancho + d.relieve, base), frente: 2 * Math.max((b - a) / 2 + d.relieve, base), alto: pantalla + ALTO_BASE[d.base], pantalla }
}

// ── La lámina a tinta ───────────────────────────────────────────────────────────────────────
/** Líneas para dibujarla de frente y un poco desde arriba, en mm y con y hacia arriba. */
export function dibujo(d, { meridianos = 26, inclina = 0.16, nv = 84 } = {}) {
  const nu = 168
  const { pos, silueta: c } = superficie(d, { nu, nv })
  const pt = (i, j) => {
    const k = (j * nu + (((i % nu) + nu) % nu)) * 3
    return [pos[k], pos[k + 1] - pos[k + 2] * inclina, pos[k + 2]]
  }
  const lineas = []
  const orilla = (lado) =>
    Array.from({ length: nv + 1 }, (_, j) => {
      let m = null
      for (let i = 0; i < nu; i++) {
        const q = pt(i, j)
        if (!m || q[0] * lado > m[0] * lado) m = q
      }
      return [m[0], m[1]]
    })
  lineas.push({ tipo: 'orilla', pts: orilla(1) }, { tipo: 'orilla', pts: orilla(-1) })
  // los meridianos que quedan de este lado, cortados donde la lámpara les da la espalda
  for (let m = 0; m < meridianos * 2; m++) {
    const i = Math.round((m / (meridianos * 2)) * nu)
    let trozo = []
    const cierra = () => {
      if (trozo.length > 2) lineas.push({ tipo: 'fina', pts: trozo })
      trozo = []
    }
    for (let j = 0; j <= nv; j++) {
      const q = pt(i, j)
      if (q[2] * Math.sign(c.nr[j] || 1) > 0.5) trozo.push([q[0], q[1]])
      else cierra()
    }
    cierra()
  }
  const aro = (j, medio) => {
    const p = []
    for (let i = 0; i <= nu; i++) {
      const q = pt(i, j)
      if (!medio || q[2] >= -0.5) p.push([q[0], q[1], q[2]])
    }
    if (medio) p.sort((a, b) => a[0] - b[0])
    return p.map(([x, y]) => [x, y])
  }
  // lo grabado, hasta donde se alcanza a ver
  if (d.grabado) {
    const grueso = 2 * (grabadoDe(d)?.medio || 0)
    for (const t of trazosPuestos(d)) {
      let trozo = []
      const cierra = () => {
        if (trozo.length > 1) lineas.push({ tipo: 'grabado', ancho: grueso, pts: trozo })
        trozo = []
      }
      for (const [u, s] of t) {
        const j = tope((s / c.largo) * nv, 0, nv - 1e-6)
        const [i0, j0] = [Math.floor(u * nu), Math.floor(j)]
        const [a, b] = [u * nu - i0, j - j0]
        const [p, q, r, w] = [pt(i0, j0), pt(i0 + 1, j0), pt(i0, j0 + 1), pt(i0 + 1, j0 + 1)]
        const v = [0, 1, 2].map((e) => mezcla(mezcla(p[e], q[e], a), mezcla(r[e], w[e], a), b))
        if (v[2] > 0.5) trozo.push([v[0], v[1]])
        else cierra()
      }
      cierra()
    }
  }
  lineas.push({ tipo: 'orilla', pts: aro(nv, false) }, { tipo: 'orilla', pts: aro(0, true) })
  return lineas
}
