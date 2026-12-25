/* Las formas: cada lámpara se calcula una vez y vive en la tarjeta de video como dos imágenes (posición y
   normal). Cambiar de una a otra ya no mueve ni un vértice desde JavaScript. 1 unidad = 100 mm. */
import { ClampToEdgeWrapping, Color, DataTexture, FloatType, LinearFilter, NearestFilter, RGBAFormat, RedFormat, SRGBColorSpace, UnsignedByteType } from 'three'
import * as L from '../../motor/index.js'

export const COLUMNAS = 128
export const RENGLONES = 160
export const mm = 0.01
export const BANDA = 0.62 // qué tanto de la lámpara está cambiando a la vez cuando una se vuelve otra

const formas = new WeakMap()
const textura = (datos) => {
  const t = new DataTexture(datos, COLUMNAS, RENGLONES, RGBAFormat, FloatType)
  t.minFilter = t.magFilter = NearestFilter
  t.needsUpdate = true
  return t
}

function normales(P) {
  const N = new Float32Array(P.length)
  for (let j = 0; j < RENGLONES; j++) {
    const j0 = Math.max(0, j - 1) * COLUMNAS
    const j1 = Math.min(RENGLONES - 1, j + 1) * COLUMNAS
    for (let i = 0; i < COLUMNAS; i++) {
      const a = (j * COLUMNAS + ((i + 1) % COLUMNAS)) * 4
      const b = (j * COLUMNAS + ((i + COLUMNAS - 1) % COLUMNAS)) * 4
      const c = (j1 + i) * 4
      const d = (j0 + i) * 4
      const [ux, uy, uz] = [P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]]
      const [sx, sy, sz] = [P[c] - P[d], P[c + 1] - P[d + 1], P[c + 2] - P[d + 2]]
      const x = sy * uz - sz * uy
      const y = sz * ux - sx * uz
      const z = sx * uy - sy * ux
      const l = Math.hypot(x, y, z) || 1
      const k = (j * COLUMNAS + i) * 4
      N[k] = x / l
      N[k + 1] = y / l
      N[k + 2] = z / l
    }
  }
  return N
}

const c1 = new Color()
const c2 = new Color()
/** Tres renglones de color a lo alto: el plástico apagado, por donde pasa la luz y la orilla. */
function tintes(d) {
  const n = 256
  const F = L.franjas(d)
  const b = new Uint8Array(n * 3 * 4)
  const en = (h) => L.colorDe((F.find((f) => h < f.hasta) || F[F.length - 1]).color)
  const pon = (fila, i, c) => {
    const k = (fila * n + i) * 4
    b[k] = Math.round(c.r * 255)
    b[k + 1] = Math.round(c.g * 255)
    b[k + 2] = Math.round(c.b * 255)
    b[k + 3] = 255
  }
  const sinConvertir = (hex, c) => c.setStyle(hex, SRGBColorSpace).convertLinearToSRGB()
  for (let i = 0; i < n; i++) {
    const h = (i + 0.5) / n
    pon(0, i, sinConvertir(en(h).plastico, c1))
    // la luz junta los colores vecinos: por eso dos franjas delgadas prendidas se ven como un tercero
    for (const [fila, cual] of [[1, 'luz'], [2, 'orilla']]) {
      c2.setRGB(0, 0, 0)
      let w = 0
      for (let q = -3; q <= 3; q++) {
        const g = Math.exp((-q * q) / 5)
        sinConvertir(en(L.tope(h + q * 0.008, 0, 0.9999))[cual], c1)
        c2.r += c1.r * g
        c2.g += c1.g * g
        c2.b += c1.b * g
        w += g
      }
      c2.multiplyScalar(1 / w)
      pon(fila, i, c2)
    }
  }
  const t = new DataTexture(b, n, 3, RGBAFormat, UnsignedByteType)
  t.colorSpace = SRGBColorSpace
  t.minFilter = t.magFilter = LinearFilter
  t.wrapS = t.wrapT = ClampToEdgeWrapping
  t.needsUpdate = true
  return t
}

const TIPO = Object.fromEntries(L.TEXTURAS.map((t, i) => [t, i]))

// ── Lo grabado: su mapa de distancias, de menos seis a seis milímetros ──
const enUno = (W, H, datos) => {
  const t = new DataTexture(datos, W, H, RedFormat, UnsignedByteType)
  t.minFilter = t.magFilter = LinearFilter
  t.wrapS = t.wrapT = ClampToEdgeWrapping
  t.unpackAlignment = 1
  t.needsUpdate = true
  return t
}
/** Dos renglones: cuánta pared se lleva recorrida en cada columna y en cada rumbo, menos la vuelta. Es lo que una letra se tiene que correr
    para medir lo mismo en todos lados y quedar de frente. */
const dosFilas = (datos) => {
  const t = new DataTexture(datos, COLUMNAS, 2, RedFormat, FloatType)
  t.minFilter = t.magFilter = NearestFilter
  t.needsUpdate = true
  return t
}
export const SIN_GRABAR = { mapa: enUno(1, 1, new Uint8Array([255])), va: dosFilas(new Float32Array(COLUMNAS * 2)), uno: [0, 1, 0, 1], dos: [1, 1, 1, 0] }
const mapas = new Map()
function grabadoDe(d) {
  const G = L.grabadoDe(d)
  if (!G) return SIN_GRABAR
  let mapa = mapas.get(G.clave)
  if (!mapa) {
    mapas.set(G.clave, (mapa = enUno(G.W, G.H, Uint8Array.from(G.datos, (l) => Math.round(((Math.max(-6, Math.min(6, l)) + 6) / 12) * 255)))))
    if (mapas.size > 24) { // al escribir se hace uno por letra: los de hace rato dejan su lugar
      const [k, viejo] = mapas.entries().next().value
      viejo.dispose()
      mapas.delete(k)
    }
  }
  const va = d.lados || d.planta ? dosFilas(Float32Array.from({ length: COLUMNAS * 2 }, (_, k) => { const u = (k % COLUMNAS) / COLUMNAS; return (k < COLUMNAS ? G.va(u) : G.hacia(u)) - u })) : SIN_GRABAR.va
  return { mapa, va, uno: [G.veces, G.vuelta, G.centro, G.filas], dos: [G.W * L.PIXEL, G.H * L.PIXEL, G.paso, G.sale] }
}

/** Los datos de la lámpara que no son malla: base, foco, piel y la luz que sale por cada quinta parte. */
function resumen(d, P, c, plan) {
  const alto = (c.y1 - c.y0) * mm
  const cuello = L.cuelloDe(d) * mm
  const foco = plan ? plan.foco : { id: 'bulbo', sube: cuello / mm, centro: cuello / mm + 64, largo: 100, radio: 30 }
  let ancho = 0
  for (let k = 0; k < P.length; k += 4) ancho = Math.max(ancho, Math.hypot(P[k], P[k + 2]))
  const medio = Math.min(foco.centro * mm, alto * 0.72)
  const largo = foco.id === 'bulbo' || foco.id === 'globo' ? 0.16 : 0.4
  const F = L.franjas(d)
  const emite = []
  for (let q = 0; q < 5; q++) {
    let flujo = 0
    let ys = 0
    let rs = 0
    let w = 0
    const col = [0, 0, 0]
    for (let j = 0; j < RENGLONES; j++) {
      const h = (c.y[j] - c.y0) / (c.y1 - c.y0)
      if (h < q / 5 || h > (q + 1) / 5 + 1e-6) continue
      const r = Math.max(c.r[j] * mm, 0.05)
      const y = (c.y[j] - c.y0) * mm
      const dy = y - medio
      const d2 = r * r + dy * dy
      // lo que recibe la pared del foco, de frente, más lo que rebota adentro
      const cos = Math.max(0, (r * c.nr[j] + dy * c.ny[j]) / Math.sqrt(d2))
      const e = (cos / (d2 + 0.06) + 0.35) * r
      const k = L.colorDe((F.find((f) => h < f.hasta) || F[F.length - 1]).color)
      c1.set(k.luz)
      col[0] += c1.r * e
      col[1] += c1.g * e
      col[2] += c1.b * e
      flujo += e
      ys += y * e
      rs += r * e
      w++
    }
    const ds = (c.largo * mm) / RENGLONES
    const k = flujo ? ds * 1.05 : 0
    emite.push({ r: col[0] * k, g: col[1] * k, b: col[2] * k, y: flujo ? ys / flujo : ((q + 0.5) / 5) * alto, ancho: flujo ? rs / flujo : 0.3, w })
  }
  return {
    alto,
    ancho,
    cuello,
    base: d.base,
    altoBase: L.ALTO_BASE[d.base] * mm,
    pie: L.radioBase(d) * mm,
    foco: { id: foco.id, sube: foco.sube * mm, y0: Math.max(0.05, medio - largo), y1: medio + largo * 0.7, radio: foco.radio * mm, largo: foco.largo * mm },
    tex: [d.densidad, c.largo, d.relieve * (d.textura === 'lisa' ? 0 : 1), TIPO[d.textura]],
    mas: [d.giro / 360, L.VUELTAS.indexOf(d.vuelta), L.grabadoDe(d)?.acomoda || 0],
    grabado: grabadoDe(d),
    sombra: [d.densidad, d.planta ? 2 : d.lados || 0, d.lados || d.planta ? d.marca : 0],
    emite,
    cortes: plan ? plan.uniones.map((u) => u.en) : [],
  }
}

const moldes = new Map() // lo caro de una lámpara de un solo color: su forma y su plan. Con otro color es la misma
const claveDe = ({ colores, cortes, mezcla, ...forma }) => (colores.length === 1 ? JSON.stringify(forma) : null)

/** La forma de un diseño. Se guarda: pedir la misma lámpara dos veces no cuesta nada, y cambiarle el color casi tampoco. */
export function formaDe(d, rapido = false) {
  const hay = formas.get(d)
  if (hay && (rapido || !hay.rapido)) return hay
  const clave = rapido ? null : claveDe(d)
  const molde = clave && moldes.get(clave)
  if (molde) {
    const { P, N, pos, nor, c, plan } = molde
    const f = { d, P, N, rapido, pos, nor, tin: tintes(d), ...resumen(d, P, c, plan) }
    formas.set(d, f)
    return f
  }
  const { pos, silueta: c } = L.superficie(d, { nu: COLUMNAS, nv: RENGLONES - 1 })
  const P = new Float32Array(COLUMNAS * RENGLONES * 4)
  const alto = c.y1 - c.y0 || 1
  for (let k = 0, q = 0; q < pos.length; q += 3, k += 4) {
    P[k] = pos[q] * mm
    P[k + 1] = pos[q + 1] * mm
    P[k + 2] = pos[q + 2] * mm
    P[k + 3] = pos[q + 1] / alto
  }
  const N = normales(P)
  const T = L.texturaEn(d, RENGLONES - 1) // cuánta textura lleva cada renglón: viaja en el lugar que sobraba de la normal
  for (let k = 0; k < N.length; k += 4) N[k + 3] = T[Math.floor(k / 4 / COLUMNAS)]
  const plan = rapido ? null : L.planea(d)
  const f = { d, P, N, rapido, pos: textura(P), nor: textura(N), tin: tintes(d), ...resumen(d, P, c, plan) }
  formas.set(d, f)
  if (clave) {
    moldes.set(clave, { P, N, pos: f.pos, nor: f.nor, c, plan })
    if (moldes.size > 24) moldes.delete(moldes.keys().next().value)
  }
  return f
}

/** Una forma a medio camino, para cuando cambias de idea antes de que termine de imprimirse. */
export function formaEntre(a, b, paso) {
  const P = new Float32Array(a.P.length)
  const N = new Float32Array(a.N.length)
  for (let j = 0; j < RENGLONES; j++) {
    const m = L.suave(L.tope((paso * (1 + BANDA) - j / (RENGLONES - 1)) / BANDA, 0, 1))
    for (let k = j * COLUMNAS * 4; k < (j + 1) * COLUMNAS * 4; k++) {
      P[k] = a.P[k] + (b.P[k] - a.P[k]) * m
      N[k] = a.N[k] + (b.N[k] - a.N[k]) * m
    }
  }
  const t = L.suave(paso)
  const q = t > 0.5 ? b : a
  const mez = (x, y) => x + (y - x) * t
  return {
    ...q,
    P,
    N,
    pos: textura(P),
    nor: textura(N),
    suelta: true,
    alto: mez(a.alto, b.alto),
    ancho: mez(a.ancho, b.ancho),
    pie: mez(a.pie, b.pie),
    cuello: mez(a.cuello, b.cuello),
    altoBase: a.base === b.base ? mez(a.altoBase, b.altoBase) : q.altoBase,
    emite: a.emite.map((e, i) => Object.fromEntries(Object.keys(e).map((k) => [k, mez(e[k], b.emite[i][k])]))),
    cortes: [],
  }
}

export function suelta(f) {
  if (!f?.suelta) return
  f.pos.dispose()
  f.nor.dispose()
}
/** Las que ya no se usan dejan su lugar en la tarjeta de video. */
export function olvida(d) {
  const f = formas.get(d)
  if (!f) return
  if (![...moldes.values()].some((m) => m.pos === f.pos)) {
    f.pos.dispose()
    f.nor.dispose()
  }
  f.tin.dispose()
  if (f.grabado.va !== SIN_GRABAR.va) f.grabado.va.dispose()
  formas.delete(d)
}
