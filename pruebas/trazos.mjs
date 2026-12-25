/* Trazos extravagantes para probar el motor: hongos, relojes de arena, espirales, zigzags, ganchos y garabatos.
   Son los que haría alguien que quiere ver si la página aguanta. */
import { azar } from '../motor/index.js'

const TAU = Math.PI * 2
/** Une puntos clave con una curva suave y le pone pulso de mano. */
function mano(claves, r, pulso = 0.5, recta = false) {
  const P = []
  for (let i = 0; i < claves.length - 1; i++) {
    const [p0, p1, p2, p3] = [claves[i - 1] || claves[i], claves[i], claves[i + 1], claves[i + 2] || claves[i + 1]]
    const n = Math.max(3, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 2.5))
    for (let k = 0; k < n; k++) {
      const t = k / n
      P.push([0, 1].map((e) => (recta ? p1[e] + (p2[e] - p1[e]) * t : 0.5 * (2 * p1[e] + (p2[e] - p0[e]) * t + (2 * p0[e] - 5 * p1[e] + 4 * p2[e] - p3[e]) * t * t + (3 * p1[e] - p0[e] - 3 * p2[e] + p3[e]) * t * t * t)) + (r() - 0.5) * pulso))
    }
  }
  P.push(claves[claves.length - 1])
  return P
}

export const TIPOS = {
  hongo: (r) => {
    const R = 55 + 55 * r()
    const h = 60 + 70 * r()
    const c = 14 + 22 * r()
    const caida = 26 * r()
    return mano([[c + 10 * r(), 0], [c, h * 0.5], [c + 2, h], [R * 0.6, h + 4 - caida * 0.3], [R, h - caida + 6], [R + 3, h + 12], [R * 0.75, h + 45], [R * 0.35, h + 62], [2 + 18 * r(), h + 68]], r)
  },
  reloj: (r) => {
    const R = 50 + 50 * r()
    const c = 5 + 24 * r()
    const h = 150 + 80 * r()
    const m = h * (0.35 + 0.35 * r())
    return mano([[R, 0], [R * 0.92, h * 0.12], [c, m], [R * (0.7 + 0.4 * r()), h * 0.9], [R, h]], r)
  },
  zigzag: (r) => {
    const n = 4 + Math.floor(r() * 7)
    const h = 130 + 100 * r()
    const a = 32 + 20 * r()
    const b = a + 14 + 40 * r()
    return mano(Array.from({ length: n + 1 }, (_, i) => [i % 2 ? b : a, (i / n) * h]), r, 0.4, true)
  },
  espiral: (r) => {
    const h = 80 + 60 * r()
    const c = 48 + 14 * r()
    const g = 26 + 16 * r()
    const v = 1.1 + 0.8 * r()
    const P = mano([[c, 0], [c - 8, h * 0.4], [c + 2, h]], r)
    for (let i = 1; i <= 60; i++) {
      const t = i / 60
      const u = Math.PI - t * TAU * v
      const q = g * (1 - t * 0.78)
      P.push([c + 2 + g + q * Math.cos(u), h + q * Math.sin(u) * 1])
    }
    return P
  },
  gancho: (r) => {
    const h = 130 + 70 * r()
    const c = 30 + 25 * r()
    const R = c + 30 + 30 * r()
    const baja = 25 + 60 * r()
    return mano([[c + 12, 0], [c, h * 0.5], [c + 4, h], [(c + R) / 2, h + 16], [R, h], [R + 4, h - baja]], r)
  },
  garabato: (r) => {
    const h = 150 + 80 * r()
    const n = 6 + Math.floor(r() * 5)
    return mano(Array.from({ length: n }, (_, i) => [22 + 85 * r(), (i / (n - 1)) * h + (i && i < n - 1 ? (r() - 0.5) * 60 : 0)]), r)
  },
  nudo: (r) => {
    const h = 150 + 60 * r()
    const c = 55 + 15 * r()
    const g = 14 + 16 * r()
    return mano([[c, 0], [c - 6, h * 0.35], [c + g, h * 0.5 + g], [c + g * 2, h * 0.5], [c + g, h * 0.5 - g], [c - 4, h * 0.55], [c, h * 0.8], [c - 10, h]], r)
  },
  platos: (r) => {
    const n = 2 + Math.floor(r() * 3)
    const h = 170 + 60 * r()
    const a = 24 + 16 * r()
    const P = []
    for (let i = 0; i < n; i++) {
      const y = (i / n) * h
      const q = h / n
      const R = 60 + 50 * r()
      P.push([a, y], [a + 2, y + q * 0.3], [R, y + q * 0.38], [R, y + q * 0.62], [a + 2, y + q * 0.7])
    }
    P.push([a, h])
    return mano(P, r, 0.4, r() < 0.5)
  },
  esfera: (r) => {
    const R = 70 + 40 * r()
    const a0 = -Math.PI / 2 + 0.25 + 0.3 * r()
    const a1 = Math.PI / 2 - 0.1 - 0.4 * r()
    return Array.from({ length: 90 }, (_, i) => {
      const u = a0 + ((a1 - a0) * i) / 89
      return [R * Math.cos(u) + (r() - 0.5) * 0.4, R * Math.sin(u) + (r() - 0.5) * 0.4]
    })
  },
  picos: (r) => {
    const h = 160 + 70 * r()
    const P = []
    let y = 0
    while (y < h) {
      P.push([40 + 12 * r(), y])
      y += 8 + 14 * r()
      P.push([60 + 55 * r(), Math.min(h, y)])
      y += 6 + 10 * r()
    }
    return mano(P, r, 0.3, true)
  },
  cono: (r) => mano([[8 + 8 * r(), 0], [30 + 20 * r(), 90 + 30 * r()], [90 + 25 * r(), 170 + 60 * r()]], r),
  recta: (r) => mano([[45 + 50 * r(), 0], [45 + 50 * r(), 120 + 100 * r()]], r),
}

/** `n` trazos repartidos entre todos los tipos. La misma semilla da los mismos. */
export function extravagantes(n, semilla = 7) {
  const nombres = Object.keys(TIPOS)
  return Array.from({ length: n }, (_, i) => {
    const r = azar(semilla * 1000 + i)
    const tipo = nombres[i % nombres.length]
    return { tipo, puntos: TIPOS[tipo](r), lados: r() < 0.5 ? 0 : 3 + Math.floor(r() * 7), giro: Math.round((r() - 0.5) * 40) * 6, marca: 0.2 + 0.5 * r() }
  })
}

/** Treinta hechos a mano, con nombre: lo que de verdad dibuja la gente cuando le dan una hoja. */
export const A_MANO = [
  ['florero de la abuela', [[42, 0], [70, 40], [82, 80], [60, 130], [34, 165], [48, 195]]],
  ['botella', [[48, 0], [50, 90], [46, 120], [22, 150], [20, 200], [26, 206]]],
  ['trompo', [[16, 0], [30, 25], [92, 90], [98, 110], [70, 140], [24, 160], [20, 190]]],
  ['manzana', [[24, 0], [60, 8], [90, 50], [92, 95], [66, 132], [30, 130], [14, 118]]],
  ['campana', [[100, 0], [88, 14], [62, 60], [52, 120], [30, 160], [8, 172]]],
  ['paraguas', [[12, 0], [12, 120], [60, 112], [104, 86], [108, 92], [88, 140], [48, 172], [4, 184]]],
  ['hongo de Mario', [[34, 0], [38, 40], [32, 66], [70, 58], [104, 74], [106, 110], [80, 150], [36, 172], [3, 176]]],
  ['nave', [[20, 0], [36, 30], [110, 70], [112, 80], [50, 110], [40, 140], [10, 160]]],
  ['pagoda', [[46, 0], [40, 40], [96, 48], [60, 66], [40, 80], [38, 110], [82, 118], [50, 134], [30, 148], [28, 176], [64, 184], [20, 214]], true],
  ['panal', [[40, 0], [76, 24], [84, 48], [72, 70], [86, 94], [74, 118], [70, 142], [48, 170], [20, 188]]],
  ['cactus', [[40, 0], [46, 60], [44, 110], [64, 112], [78, 130], [74, 160], [60, 170], [50, 150], [40, 190], [12, 208]]],
  ['copa', [[70, 0], [60, 8], [12, 20], [10, 80], [40, 100], [78, 140], [82, 200]]],
  ['tornado', [[18, 0], [40, 30], [26, 50], [62, 80], [40, 104], [88, 140], [64, 160], [112, 200], [96, 214]]],
  ['reloj de arena', [[80, 0], [78, 20], [10, 104], [76, 190], [80, 210]]],
  ['escalera', [[96, 0], [96, 40], [72, 40], [72, 90], [48, 90], [48, 140], [26, 140], [26, 200]], true],
  ['corona', [[54, 0], [58, 50], [80, 90], [70, 130], [100, 180], [84, 150], [66, 120]]],
  ['medusa', [[30, 60], [50, 30], [72, 50], [92, 20], [110, 70], [96, 130], [50, 168], [4, 176]]],
  ['calabaza', [[30, 0], [80, 10], [104, 50], [100, 90], [70, 122], [30, 116], [16, 124], [14, 150]]],
  ['tache', [[90, 0], [30, 80], [88, 160], [84, 168]], true],
  ['caracol', [[50, 0], [48, 80], [60, 130], [92, 142], [108, 112], [90, 88], [74, 104], [84, 116]]],
  ['pino', [[20, 0], [20, 30], [90, 34], [48, 80], [74, 82], [36, 126], [56, 128], [6, 200]], true],
  ['gota', [[24, 0], [70, 20], [86, 60], [72, 108], [36, 160], [6, 210]]],
  ['hueso', [[70, 0], [82, 20], [70, 40], [36, 60], [34, 130], [68, 150], [80, 172], [66, 192]]],
  ['olla', [[60, 0], [96, 12], [104, 70], [98, 108], [108, 116], [104, 124]]],
  ['rayo', [[70, 0], [50, 60], [92, 74], [40, 130], [84, 142], [30, 220]], true],
  ['gusano', [[52, 0], [74, 16], [52, 34], [76, 52], [54, 70], [78, 90], [56, 108], [76, 128], [54, 146], [60, 170]]],
  ['volcán', [[108, 0], [70, 70], [44, 130], [36, 150], [50, 160], [30, 170]]],
  ['faro', [[70, 0], [46, 130], [62, 134], [62, 146], [40, 150], [40, 190], [58, 194], [8, 226]], true],
  ['ánfora', [[30, 0], [26, 12], [84, 90], [88, 120], [40, 170], [28, 190], [52, 214]]],
  ['garabato de bebé', [[40, 0], [100, 40], [30, 60], [96, 90], [20, 120], [100, 100], [60, 160], [30, 140], [90, 200]]],
].map(([nombre, claves, recta], i) => ({ tipo: nombre, puntos: mano(claves, azar(900 + i), 0.5, !!recta), lados: [0, 0, 5, 0, 8, 0][i % 6], giro: [0, 0, 60, 0, 0, 0][i % 6], marca: 0.35 }))

// ── Como lo hace un dedo en el celular ──
const u = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)))
const une = (...L) => L.flat()
const recta = (a, b, n = 14) => u(n, (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
const arco = (cx, cy, rx, ry, g0, g1, n = 24) => u(n, (t) => { const g = ((g0 + (g1 - g0) * t) * Math.PI) / 180; return [cx + rx * Math.cos(g), cy + ry * Math.sin(g)] })
const DEDO = {
  // la de la captura: tallo delgado, copa, y al final se mete y vuelve a subir
  tallo: une(recta([17, 0], [17, 58]), recta([17, 58], [42, 60]), recta([42, 62], [56, 170], 20), recta([54, 172], [30, 150]), recta([26, 150], [26, 215]), recta([26, 215], [4, 222], 8)),
  copa: une(recta([12, 0], [13, 90], 20), arco(13, 170, 52, 78, -88, 60, 30)),
  hongo: une(recta([20, 0], [22, 110], 20), recta([22, 110], [70, 100], 12), arco(8, 104, 68, 70, 0, 85, 30)),
  gota: une(arco(0, 70, 62, 70, -80, 20, 26), recta([58, 95], [8, 220], 26)),
  globo: arco(0, 95, 78, 92, -78, 84, 40),
  reloj: u(50, (t) => [48 - 30 * Math.sin(Math.PI * t) ** 2 + 6 * t, 210 * t]),
  ondas: u(60, (t) => [52 + 12 * Math.sin(t * 19), 215 * t]),
  jarron: u(50, (t) => [34 + 34 * Math.max(0, Math.sin(Math.PI * t * 1.1)) ** 1.4 * (1 - 0.35 * t), 220 * t]),
  aguja: u(40, (t) => [16 + 4 * Math.sin(t * 6), 230 * t]),
  campana: u(40, (t) => [24 + 52 * t ** 2.4, 200 * t]),
  sombrero: une(recta([30, 0], [30, 80]), recta([30, 80], [88, 88], 12), recta([88, 88], [40, 170], 20), recta([40, 170], [36, 190], 6)),
  // los que no siguen la instrucción
  completa: une(recta([-45, 0], [-60, 110], 20), arco(0, 110, 60, 90, 180, 0, 40), recta([60, 110], [45, 0], 20)), // el contorno entero, de un lado al otro
  cerrada: une(recta([10, 0], [62, 60], 16), recta([62, 60], [55, 190], 24), recta([55, 190], [2, 200], 12), recta([2, 200], [2, 8], 24)), // regresa por el eje
  zigzag: une(recta([30, 0], [70, 40], 8), recta([70, 40], [28, 80], 8), recta([28, 80], [70, 120], 8), recta([70, 120], [28, 160], 8), recta([28, 160], [60, 200], 8)),
  rizo: une(recta([40, 0], [48, 80], 14), arco(70, 100, 24, 24, 200, 540, 40), recta([48, 110], [36, 210], 18)),
  garabato: u(120, (t) => [45 + 26 * Math.sin(t * 31) * Math.cos(t * 7), 200 * t + 18 * Math.sin(t * 44)]),
  chaparra: u(30, (t) => [40 + 40 * Math.sin(Math.PI * t), 70 * t]),
  corta: u(24, (t) => [30 + 12 * Math.sin(t * 5), 95 * t + 20]),
}
/** El pulso: un temblor suave, distinto en cada trazo. */
function conPulso(P, semilla = 1, cuanto = 1.6) {
  let s = semilla * 9301 + 7
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 2
  let [dx, dy] = [0, 0]
  return P.map(([x, y]) => { dx = dx * 0.72 + r() * cuanto * 0.7; dy = dy * 0.72 + r() * cuanto * 0.7; return [x + dx, y + dy] })
}
/** Trazos de todos los días y también los de quien no sigue la instrucción: el contorno completo, el que regresa por en medio, el garabato. */
export const DE_DEDO = Object.entries(DEDO).map(([tipo, P]) => ({ tipo, puntos: conPulso(P, tipo.length * 13 + tipo.charCodeAt(0)) }))
