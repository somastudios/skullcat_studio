/* Del trazo a la lámpara
   Aquí se decide qué tanto se le hace caso a la mano: todo. Se quita el temblor de un milímetro, se
   respetan esquinas, ganchos y regresos, y lo que se cruza se desenreda sin mover el dibujo. */
import { TOPES, sanea, tope } from './lampara.js'

const largo = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** Los mismos puntos, repartidos a `cada` milímetros. */
function reparte(P, cada) {
  const s = [0]
  for (let i = 1; i < P.length; i++) s.push(s[i - 1] + largo(P[i], P[i - 1]))
  const total = s[s.length - 1]
  const n = Math.max(2, Math.round(total / cada))
  const Q = []
  let i = 1
  for (let j = 0; j <= n; j++) {
    const q = (j / n) * total
    while (i < s.length - 1 && s[i] < q) i++
    const t = tope((q - s[i - 1]) / (s[i] - s[i - 1] || 1), 0, 1)
    Q.push([P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t])
  }
  return Q
}

/** Quita el temblor con una campana de ancho `sigma` puntos, sin cruzar las esquinas ni mover las puntas. */
function alisa(P, sigma, esquinas = [], cerrada = false) {
  const n = P.length
  const radio = Math.ceil(sigma * 2.5)
  const cortes = [0, ...esquinas, n - 1]
  return P.map((p, i) => {
    if (!cerrada && cortes.includes(i)) return [...p]
    let a = 0
    let b = n - 1
    if (!cerrada) {
      for (const c of cortes) {
        if (c <= i) a = c
        if (c >= i) {
          b = c
          break
        }
      }
    }
    const k = cerrada ? radio : Math.min(radio, i - a, b - i) // la campana se angosta al llegar a una esquina
    let x = 0
    let y = 0
    let w = 0
    for (let j = -k; j <= k; j++) {
      const q = P[cerrada ? (((i + j) % n) + n) % n : i + j]
      const g = Math.exp((-j * j) / (2 * sigma * sigma))
      x += q[0] * g
      y += q[1] * g
      w += g
    }
    return [x / w, y / w]
  })
}

/** Dónde dobla de golpe: compara hacia dónde iba y hacia dónde va. `P` viene a 1 mm entre puntos. */
function buscaEsquinas(P, grados = 44) {
  const n = P.length
  const giro = new Float64Array(n)
  for (let i = 3; i < n - 3; i++) {
    const a = Math.max(0, i - 7)
    const b = Math.min(n - 1, i + 7)
    const u = [P[i - 1][0] - P[a][0], P[i - 1][1] - P[a][1]]
    const v = [P[b][0] - P[i + 1][0], P[b][1] - P[i + 1][1]]
    giro[i] = (Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])) * 180) / Math.PI
  }
  const E = []
  for (let i = 3; i < n - 3; i++) {
    if (giro[i] < grados) continue
    let mayor = true
    for (let j = Math.max(3, i - 6); j <= Math.min(n - 4, i + 6); j++) if (giro[j] > giro[i] || (giro[j] === giro[i] && j < i)) mayor = false
    // una esquina de verdad cambia en 2 o 3 mm; una curva cerrada reparte el giro
    if (mayor && giro[i] - (giro[Math.max(0, i - 6)] + giro[Math.min(n - 1, i + 6)]) / 2 > grados * 0.55) E.push(i)
  }
  return E
}

/** Dónde se cruza la línea consigo misma, o null. */
function cruce(P) {
  const n = P.length
  for (let i = 0; i < n - 3; i++) {
    const [ax, ay] = P[i]
    const [bx, by] = P[i + 1]
    for (let j = n - 2; j > i + 1; j--) {
      const [cx, cy] = P[j]
      const [dx, dy] = P[j + 1]
      if (Math.max(ax, bx) < Math.min(cx, dx) || Math.max(cx, dx) < Math.min(ax, bx) || Math.max(ay, by) < Math.min(cy, dy) || Math.max(cy, dy) < Math.min(ay, by)) continue
      const q = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx)
      if (Math.abs(q) < 1e-9) continue
      const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / q
      const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / q
      if (t > 0 && t < 1 && u > 0 && u < 1) return { i, j, p: [ax + (bx - ax) * t, ay + (by - ay) * t] }
    }
  }
  return null
}

/** Un nudo no se puede imprimir como una sola pared, pero el mismo dibujo recorrido al revés sí:
    la vuelta se camina en el otro sentido y la línea se toca donde antes se cruzaba. */
function desenreda(P) {
  for (let v = 0; v < 24; v++) {
    const c = cruce(P)
    if (!c) return P
    const vuelta = P.slice(c.i + 1, c.j + 1).reverse()
    const largoVuelta = vuelta.reduce((s, p, k) => (k ? s + largo(p, vuelta[k - 1]) : 0), 0)
    const antes = P.slice(0, c.i + 1)
    const despues = P.slice(c.j + 1)
    if (largoVuelta < 7) {
      P = [...antes, c.p, ...despues] // un rizo de menos de 7 mm es el pulso, no la idea
      continue
    }
    // se separan un poquito en el punto donde se tocaban
    const aparta = (p, hacia) => {
      const l = largo(p, hacia) || 1
      const k = Math.min(0.9, 0.5 * l) / l
      return [p[0] + (hacia[0] - p[0]) * k, p[1] + (hacia[1] - p[1]) * k]
    }
    const m1 = [(antes[antes.length - 1][0] + vuelta[0][0]) / 2, (antes[antes.length - 1][1] + vuelta[0][1]) / 2]
    const fin = despues[0] || c.p
    const m2 = [(vuelta[vuelta.length - 1][0] + fin[0]) / 2, (vuelta[vuelta.length - 1][1] + fin[1]) / 2]
    P = [...antes, aparta(c.p, m1), ...vuelta, aparta(c.p, m2), ...despues]
  }
  return P
}

const aSegmento = (p, a, b) => {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const t = tope(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1)
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t)
}

/** Los menos puntos que dejan la curva a menos de `error` mm del trazo. */
function resume(P, esquinas, error = 0.5, max = 60) {
  const fijos = new Set([0, P.length - 1, ...esquinas])
  let marcas = [...fijos].sort((a, b) => a - b)
  const E = new Set(esquinas)
  for (let vuelta = 0; vuelta < 40; vuelta++) {
    let agrego = false
    const nuevas = [marcas[0]]
    for (let k = 1; k < marcas.length; k++) {
      const [a, b] = [marcas[k - 1], marcas[k]]
      const p1 = P[a]
      const p2 = P[b]
      const p0 = k > 1 && !E.has(a) ? P[marcas[k - 2]] : [2 * p1[0] - p2[0], 2 * p1[1] - p2[1]]
      const p3 = k + 1 < marcas.length && !E.has(b) ? P[marcas[k + 1]] : [2 * p2[0] - p1[0], 2 * p2[1] - p1[1]]
      // la misma curva que usa lampara.js, en corto
      const t1 = Math.sqrt(largo(p0, p1)) || 1e-3
      const t2 = t1 + (Math.sqrt(largo(p1, p2)) || 1e-3)
      const t3 = t2 + (Math.sqrt(largo(p2, p3)) || 1e-3)
      const C = [p1]
      const trozos = Math.max(4, Math.ceil((b - a) / 3))
      for (let q = 1; q <= trozos; q++) {
        const t = t1 + ((t2 - t1) * q) / trozos
        C.push([0, 1].map((e) => {
          const a1 = (p0[e] * (t1 - t) + p1[e] * t) / t1
          const a2 = (p1[e] * (t2 - t) + p2[e] * (t - t1)) / (t2 - t1)
          const a3 = (p2[e] * (t3 - t) + p3[e] * (t - t2)) / (t3 - t2)
          return (((a1 * (t2 - t) + a2 * t) / t2) * (t2 - t) + ((a2 * (t3 - t) + a3 * (t - t1)) / (t3 - t1)) * (t - t1)) / (t2 - t1)
        }))
      }
      let peor = 0
      let donde = -1
      for (let i = a + 1; i < b; i++) {
        let m = Infinity
        for (let q = 1; q < C.length; q++) m = Math.min(m, aSegmento(P[i], C[q - 1], C[q]))
        // a mitad del tramo reparte mejor los puntos que pegado a una punta
        const peso = m * (0.75 + 0.5 * Math.min(i - a, b - i) / (b - a))
        if (m > error && peso > peor) {
          peor = peso
          donde = i
        }
      }
      if (donde > 0 && marcas.length + nuevas.length - k < max) {
        nuevas.push(donde)
        agrego = true
      }
      nuevas.push(b)
    }
    marcas = nuevas
    if (!agrego) break
  }
  return marcas.map((i) => [P[i][0], P[i][1], E.has(i) ? 1 : 0])
}

/** De lo que dibujó la mano a un diseño. `puntos`: [[distancia al eje, altura], …] en milímetros. */
export function desdeLinea(puntos, resto = {}, T = TOPES) {
  let P = puntos.filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1])).map(([x, y]) => [Math.max(0.5, Math.abs(x)), y])
  P = P.filter((p, i) => !i || largo(p, P[i - 1]) > 0.05)
  if (P.length < 2) return sanea(resto, T)
  let y0 = Infinity
  let y1 = -Infinity
  for (const [, y] of P) {
    y0 = Math.min(y0, y)
    y1 = Math.max(y1, y)
  }
  if (y1 - y0 < 1) return sanea(resto, T)
  if (P[0][1] > P[P.length - 1][1]) P.reverse() // el pie es la punta que quedó más abajo
  P = reparte(P, 1)
  P = alisa(P, 1.1)
  const E = buscaEsquinas(P)
  P = alisa(P, 2.4, E)
  const antes = P
  P = desenreda(P)
  const esquinas = P === antes ? E : buscaEsquinas((P = reparte(P, 1)))
  return sanea({ ...resto, perfil: undefined, linea: resume(P, esquinas) }, T)
}

/** Lo que se separa la lámpara de lo que se dibujó, en mm: el punto del trazo que quedó más lejos. */
export function desvio(puntos, d, silueta) {
  const P = puntos.map(([x, y]) => [Math.abs(x), y])
  let y0 = Infinity
  let y1 = -Infinity
  let an = 0
  for (const [x, y] of P) {
    y0 = Math.min(y0, y)
    y1 = Math.max(y1, y)
    an = Math.max(an, x)
  }
  const c = silueta(d, 600)
  const k = (c.y1 - c.y0) / (y1 - y0) // si creció o se encogió entera, no cuenta como cambio
  let peor = 0
  let suma = 0
  for (const [x, y] of P) {
    const p = [x * k, (y - y0) * k]
    let m = Infinity
    for (let j = 1; j <= 600; j++) m = Math.min(m, aSegmento(p, [c.r[j - 1], c.y[j - 1] - c.y0], [c.r[j], c.y[j] - c.y0]))
    peor = Math.max(peor, m)
    suma += m
  }
  return { peor, medio: suma / P.length, alto: c.y1 - c.y0 }
}

// ── Desde arriba ────────────────────────────────────────────────────────────────────────────
/** Un garabato visto desde arriba se vuelve la planta. Se cierra solo y se centra donde cabe el foco. */
export function desdeArriba(puntos) {
  let P = puntos.filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1])).map((p) => [p[0], p[1]])
  if (P.length < 6) return null
  P = reparte([...P, P[0]], largoDe(P) / 180)
  P.pop()
  // un ocho o un garabato: se queda la orilla de afuera
  for (let v = 0; v < 20; v++) {
    const c = cruce([...P, P[0]])
    if (!c) break
    const a = P.slice(c.i + 1, c.j + 1)
    const b = [...P.slice(c.j + 1), ...P.slice(0, c.i + 1)]
    P = [c.p, ...(Math.abs(area(a)) > Math.abs(area(b)) ? a : b)]
  }
  const orillaTotal = largoDe([...P, P[0]])
  if (P.length < 6 || Math.abs(area(P)) / (orillaTotal * orillaTotal) < 0.012) return null // una raya no encierra nada
  if (area(P) < 0) P.reverse()
  P = reparte([...P, P[0]], largoDe([...P, P[0]]) / 160)
  P.pop()
  P = alisa(P, 1.6, [], true)
  const c = centro(P)
  P = P.map(([x, y]) => [x - c[0], y - c[1]])
  // que el primer punto quede a la derecha, como en un reloj: así el giro y las costillas empiezan igual
  let i0 = 0
  P.forEach((p, i) => {
    if (Math.abs(Math.atan2(p[1], p[0])) < Math.abs(Math.atan2(P[i0][1], P[i0][0]))) i0 = i
  })
  P = [...P.slice(i0), ...P.slice(0, i0)]
  const n = 56
  P = reparte([...P, P[0]], largoDe([...P, P[0]]) / n).slice(0, n)
  const m = P.reduce((s, p) => s + Math.hypot(p[0], p[1]), 0) / n
  return P.map(([x, y]) => [Math.round((x / m) * 50) / 50, Math.round((y / m) * 50) / 50])
}
const largoDe = (P) => P.reduce((s, p, i) => (i ? s + largo(p, P[i - 1]) : 0), 0) || 1
const area = (P) => P.reduce((s, p, i) => s + p[0] * P[(i + 1) % P.length][1] - P[(i + 1) % P.length][0] * p[1], 0) / 2

/** El centro del círculo más grande que cabe adentro: ahí va el foco. */
function centro(P) {
  let x0 = Infinity
  let x1 = -Infinity
  let y0 = Infinity
  let y1 = -Infinity
  for (const [x, y] of P) {
    x0 = Math.min(x0, x)
    x1 = Math.max(x1, x)
    y0 = Math.min(y0, y)
    y1 = Math.max(y1, y)
  }
  const dentro = ([x, y]) => {
    let si = false
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > y !== P[j][1] > y && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) si = !si
    return si
  }
  const orilla = (q) => {
    if (!dentro(q)) return -1
    let m = Infinity
    for (let i = 0; i < P.length; i++) m = Math.min(m, aSegmento(q, P[i], P[(i + 1) % P.length]))
    return m
  }
  let mejor = [(x0 + x1) / 2, (y0 + y1) / 2]
  let r = orilla(mejor)
  let lado = Math.max(x1 - x0, y1 - y0) / 2
  for (let v = 0; v < 9; v++) {
    const c = mejor
    for (let i = -4; i <= 4; i++)
      for (let j = -4; j <= 4; j++) {
        const q = [c[0] + (i / 4) * lado, c[1] + (j / 4) * lado]
        const m = orilla(q)
        if (m > r + 1e-6) {
          r = m
          mejor = q
        }
      }
    lado *= 0.5
  }
  return mejor
}

const TAU = Math.PI * 2
const polar = (n, f) => Array.from({ length: n }, (_, i) => {
  const u = (i / n) * TAU
  const r = f(u)
  return [r * Math.cos(u), r * Math.sin(u)]
})
/** Plantas de sello, para quien no quiera dibujarla. */
export const PLANTAS = {
  corazon: () => desdeArriba(Array.from({ length: 90 }, (_, i) => {
    const t = (i / 90) * TAU
    return [16 * Math.sin(t) ** 3, 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)]
  })),
  estrella: () => desdeArriba(polar(200, (u) => 1 + 0.27 * Math.cos(5 * u - Math.PI / 2) + 0.06 * Math.cos(10 * u - Math.PI))),
  flor: () => desdeArriba(polar(200, (u) => 0.72 + 0.42 * Math.abs(Math.cos(3 * u)))),
  gato: () => {
    // redondo de cachetes, con dos orejas
    const oreja = (u, c, a) => Math.max(0, 1 - Math.abs(Math.atan2(Math.sin(u - c), Math.cos(u - c))) / a)
    return desdeArriba(polar(260, (u) => (1 - 0.1 * Math.sin(u)) * (1 + 0.05 * Math.cos(2 * u)) + 0.62 * Math.pow(oreja(u, Math.PI / 2 - 0.62, 0.42), 1.15) + 0.62 * Math.pow(oreja(u, Math.PI / 2 + 0.62, 0.42), 1.15)))
  },
  gota: () => desdeArriba(polar(200, (u) => 0.8 + 0.55 * Math.pow(Math.max(0, Math.cos((u - Math.PI / 2) / 2)), 9))),
}

// ── Con una voz ─────────────────────────────────────────────────────────────────────────────
/** El volumen dibuja la silueta, el tono decide los lados y lo que dura, el giro. null si no se oyó nada. */
export function desdeVoz(muestras, frecuencia, resto = {}, T = TOPES) {
  const n = muestras.length
  const bloque = Math.max(1, Math.floor(frecuencia * 0.02))
  const nivel = []
  for (let i = 0; i + bloque <= n; i += bloque) {
    let s = 0
    for (let j = 0; j < bloque; j++) s += muestras[i + j] * muestras[i + j]
    nivel.push(Math.sqrt(s / bloque))
  }
  const max = Math.max(...nivel, 0)
  if (!(max > 0.004)) return null
  const a = nivel.findIndex((x) => x > max * 0.12)
  let b = nivel.length - 1 - [...nivel].reverse().findIndex((x) => x > max * 0.12)
  if (b - a < 4) b = Math.min(nivel.length - 1, a + 4)
  const N = 24
  const radios = []
  for (let k = 0; k < N; k++) {
    const i0 = a + ((b - a) * k) / N
    const i1 = a + ((b - a) * (k + 1)) / N
    let m = 0
    for (let i = Math.floor(i0); i <= Math.min(b, Math.floor(i1)); i++) m = Math.max(m, nivel[i])
    radios.push(44 + 58 * Math.pow(m / max, 0.75))
  }
  const alto = 200
  const lisos = radios.map((r, k) => ((radios[k - 1] ?? r) + 3 * r + (radios[k + 1] ?? r)) / 5)
  // Tono: el retardo donde la voz más se parece a sí misma, en su parte más fuerte.
  const c = Math.min(n - 1, Math.max(0, nivel.indexOf(max) * bloque))
  const w = Math.min(Math.floor(frecuencia * 0.04), Math.floor((n - c) / 2))
  let mejor = 0
  let hz = 150
  for (let k = Math.floor(frecuencia / 400); k < Math.min(w, Math.floor(frecuencia / 75)); k++) {
    let s = 0
    for (let i = 0; i < w; i++) s += muestras[c + i] * muestras[c + i + k]
    if (s > mejor) {
      mejor = s
      hz = frecuencia / k
    }
  }
  const segundos = ((b - a) * bloque) / frecuencia
  return sanea({
    marca: 0.4,
    textura: 'tejida',
    densidad: 90,
    relieve: 1.2,
    pliegue: 1,
    ...resto,
    linea: lisos.map((r, k) => [r, (k / (N - 1)) * alto, 0]),
    lados: Math.round(tope(3 + (hz - 80) / 38, 3, 9)),
    giro: tope(30 + segundos * 40, 30, 150),
  }, T)
}

// ── Al azar, con gusto ──────────────────────────────────────────────────────────────────────
/** Un azar que se puede repetir: la misma semilla da la misma lámpara. */
export function azar(semilla) {
  let s = (semilla >>> 0) || 0x5bd1e995 // el cero también tiene lo suyo
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Una lámpara inventada: silueta con ritmo, lados que combinan y colores vecinos. */
export function inventa(semilla, resto = {}, T = TOPES) {
  const r = azar(semilla)
  const entre = (a, b) => a + (b - a) * r()
  const escoge = (l) => l[Math.floor(r() * l.length)]
  const alto = entre(150, 235)
  const tipo = escoge(['jarron', 'anillos', 'reloj', 'torre', 'pera', 'hongo'])
  const n = 15
  const R = entre(62, 92)
  const vueltas = Math.round(entre(2, 4))
  const fase = entre(0, TAU)
  const linea = Array.from({ length: n }, (_, i) => {
    const v = i / (n - 1)
    let q
    if (tipo === 'jarron') q = 0.72 + 0.34 * Math.sin(v * 3.4 + 0.3) - 0.18 * v + 0.22 * Math.pow(v, 6)
    else if (tipo === 'anillos') q = 0.8 + 0.2 * Math.abs(Math.sin(v * Math.PI * vueltas))
    else if (tipo === 'reloj') q = 0.62 + 0.42 * Math.pow(Math.abs(v - 0.52) * 2, 1.6)
    else if (tipo === 'torre') q = 0.78 + 0.13 * Math.sin(v * TAU * vueltas * 0.5 + fase)
    else if (tipo === 'pera') q = 0.55 + 0.5 * Math.exp(-Math.pow((v - 0.3) / 0.26, 2)) + 0.08 * v
    else q = v < 0.42 ? 0.46 - 0.1 * v : 0.46 + 0.6 * Math.pow(Math.sin(Math.min(1, (v - 0.42) / 0.5) * Math.PI * 0.92), 0.8)
    return [R * q, v * alto, 0]
  })
  const lados = escoge([0, 0, 3, 4, 5, 6, 8])
  const vecinos = { naranja: ['blanco', 'rosa'], rosa: ['purpura', 'naranja'], purpura: ['azul', 'rosa'], azul: ['blanco', 'purpura'], gris: ['blanco', 'azul'], blanco: ['naranja', 'gris'] }
  const color = escoge(COLORES_ID)
  const dos = r() < 0.35
  return sanea({
    linea,
    lados,
    marca: entre(0.18, 0.5),
    giro: lados ? escoge([0, 24, 48, 72, 96, 144]) * (r() < 0.5 ? -1 : 1) : 0,
    pliegue: escoge([0, 0.5, 1]),
    textura: escoge(['costilla', 'tejida', 'gajo', 'olas', 'panal', 'rombo']),
    densidad: Math.round(entre(44, 110)),
    relieve: entre(0.9, 2),
    colores: dos ? [color, escoge(vecinos[color])] : [color],
    mezcla: dos && r() < 0.6,
    base: escoge(['cilindro', 'disco', 'patas', 'cono']),
    ...resto,
  }, T)
}
const COLORES_ID = ['purpura', 'rosa', 'gris', 'azul', 'naranja', 'blanco']
