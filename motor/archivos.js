/* Los archivos para imprimir
   STL por pieza, un 3MF con todo separado por color, la base con su hueco para el socket y el anillo
   que une dos piezas. Milímetros, con Z hacia arriba y cada pieza ya en la postura en que se imprime. */
import { ALTO_BASE, TAU, TOPES, colorDe, detalle, franjas, hoyoDe, silueta, superficie, suave } from './lampara.js'
import { diceGrabado } from './grabado.js'
import { planea } from './plan.js'
import { codifica } from './codigo.js'

/** Lo grabado y las texturas con orillas llevan más puntos: uno cada milímetro, más o menos. */
const cada = (d, fina) => (fina === true ? detalle(d) * 1.5 : 0)
function columnas(d, fina) {
  if (typeof fina === 'number') return fina
  const pide = cada(d, fina) && Math.ceil((TAU * Math.max(...silueta(d, 200).r)) / cada(d, fina))
  return d.textura === 'lisa' ? Math.max(240, pide) : d.densidad * Math.max(fina ? 4 : 2, Math.ceil(Math.max(fina ? 220 : 120, pide) / d.densidad))
}
const renglones = (d, fina) => Math.min(420, Math.max(60, Math.round(silueta(d, 200).largo / (typeof fina === 'number' ? 3.2 : cada(d, fina) || 1.6))))

/** Cose anillos del mismo número de puntos en un cuerpo cerrado. `vuelta`: el último se une al primero.
    `dentro`: desde qué anillo se viene de regreso por la pared de adentro. Ahí la diagonal va al revés, para que caiga frente a la de afuera:
    si no, entre renglón y renglón una pared zigzaguea contra la otra y el laminador las parte en pedacitos. */
function cose(anillos, nu, vuelta, dentro = Infinity) {
  const P = []
  const C = []
  for (const a of anillos) for (const v of a) P.push(v)
  const n = anillos.length
  for (let j = 0; j < (vuelta ? n : n - 1); j++) {
    const a = j * nu
    const b = ((j + 1) % n) * nu
    for (let i = 0; i < nu; i++) {
      const k = (i + 1) % nu
      if (j < dentro) C.push(a + i, a + k, b + k, a + i, b + k, b + i)
      else C.push(a + i, a + k, b + i, a + k, b + k, b + i)
    }
  }
  if (!vuelta) {
    // tapas: un punto al centro de cada una
    for (const [j, dir] of [[0, 1], [n - 1, -1]]) {
      const c = P.length / 3
      let x = 0
      let y = 0
      for (let i = 0; i < nu; i++) {
        x += P[(j * nu + i) * 3]
        y += P[(j * nu + i) * 3 + 1]
      }
      P.push(x / nu, y / nu, P[j * nu * 3 + 2])
      for (let i = 0; i < nu; i++) {
        const k = (i + 1) % nu
        if (dir > 0) C.push(c, j * nu + k, j * nu + i)
        else C.push(c, j * nu + i, j * nu + k)
      }
    }
  }
  return derecho({ puntos: Float32Array.from(P), caras: Uint32Array.from(C) })
}

/** Si las caras miran para adentro, las voltea todas. */
function derecho(m) {
  const { puntos: p, caras: c } = m
  let v = 0
  for (let t = 0; t < c.length; t += 3) {
    const [a, b, e] = [c[t] * 3, c[t + 1] * 3, c[t + 2] * 3]
    v += p[a] * (p[b + 1] * p[e + 2] - p[b + 2] * p[e + 1]) - p[a + 1] * (p[b] * p[e + 2] - p[b + 2] * p[e]) + p[a + 2] * (p[b] * p[e + 1] - p[b + 1] * p[e])
  }
  if (v < 0)
    for (let t = 0; t < c.length; t += 3) {
      const x = c[t]
      c[t] = c[t + 1]
      c[t + 1] = x
    }
  m.volumen = Math.abs(v) / 6
  return m
}

/** Un anillo de la malla, ya con Z hacia arriba. */
function anillo(m, j, nu) {
  const a = new Array(nu * 3)
  for (let i = 0; i < nu; i++) {
    const k = (j * nu + i) * 3
    a[i * 3] = m.pos[k]
    a[i * 3 + 1] = -m.pos[k + 2]
    a[i * 3 + 2] = m.pos[k + 1]
  }
  return a
}

/** El borde del hoyo del piso, con un punto por cada uno del anillo `a` para que se puedan coser. */
const borde = (a, r, z) => a.map((_, i) => {
  const u = i - (i % 3)
  const l = Math.hypot(a[u], a[u + 1]) || 1
  return i % 3 === 2 ? z : (a[i] / l) * r
})

/** El cuerpo de una pieza, sin acomodar en la cama. `filas`: [desde, hasta] en renglones, o toda. */
function cuerpo(d, plan, k, { fina = true, corte = null } = {}) {
  const nu = columnas(d, fina)
  const nv = renglones(d, fina)
  const p = plan.piezas[k]
  const j0 = corte ? corte[0] : Math.round(p.desde * nv)
  const j1 = corte ? corte[1] : Math.round(p.hasta * nv)
  const fuera = superficie(d, { nu, nv, relieve: true })
  const suelo = j0 === 0 && plan.piso && !plan.piso.aparte ? plan.piso : null
  if (plan.modo === 'florero' && !corte) {
    // Va maciza: en florero el laminador sigue la orilla y nada más. El hoyo mide de hondo lo que el piso de grueso
    const A = []
    for (let j = j0; j <= j1; j++) A.push(anillo(fuera, j, nu))
    const z = A[0][2]
    if (suelo) A.unshift(borde(A[0], suelo.hoyo, z + suelo.alto), borde(A[0], suelo.hoyo, z))
    return cose(A, nu, false)
  }
  // la pared de adentro lleva la misma textura: así miden parejo dos líneas y no quedan huequitos que rellenar, que tardan el doble
  const grueso = Math.max(plan.pared, 1.2) // un laminador no sabe hacer de varios colores una sola línea: para él siempre van dos
  const dentro = superficie(d, { nu, nv, relieve: true, hunde: grueso })
  const orilla = superficie(d, { nu, nv, relieve: true, hunde: grueso, plano: true })
  const c = fuera.silueta
  const A = []
  for (let j = j0; j <= j1; j++) A.push(anillo(fuera, j, nu))
  const regreso = A.length
  const pie = c.y[0] - c.y0
  for (let j = j1; j >= j0; j--) {
    if (suelo && c.y[j] - c.y0 < pie + suelo.alto + 0.2) continue
    // Las orillas van planas, para que asienten en la cama y en la pieza que sigue
    const q = anillo(j === j0 || j === j1 ? orilla : dentro, j, nu)
    const f = anillo(fuera, j, nu)
    for (const [punta, vecina] of [[j0, j0 + 1], [j1, j1 - 1]]) {
      if (j === punta || Math.abs(j - punta) > 10) continue
      const z = c.y[punta] - c.y0
      const abajo = c.y[vecina] > c.y[punta]
      for (let i = 2; i < q.length; i += 3) q[i] = abajo ? Math.max(q[i], z) : Math.min(q[i], z)
    }
    // cerca del eje la pared de adentro no puede pasarse al otro lado
    for (let i = 0; i < nu; i++) {
      const [x, y] = [f[i * 3], f[i * 3 + 1]]
      const l = Math.hypot(x, y) || 1
      const va = (q[i * 3] * x + q[i * 3 + 1] * y) / l
      const min = Math.min(0.35, l * 0.5)
      if (va < min) {
        q[i * 3] = (x / l) * min
        q[i * 3 + 1] = (y / l) * min
      }
    }
    A.push(q)
  }
  if (suelo) A.push(borde(A[0], suelo.hoyo, pie + suelo.alto), borde(A[0], suelo.hoyo, pie))
  return cose(A, nu, true, regreso)
}

/** Las pone como se imprimen: volteadas si toca y apoyadas en la cama, todas juntas. */
function enCama(mallas, volteada = false) {
  const lista = Array.isArray(mallas) ? mallas : [mallas]
  let z = Infinity
  for (const { puntos: p } of lista)
    for (let i = 0; i < p.length; i += 3) {
      if (volteada) {
        p[i + 1] = -p[i + 1]
        p[i + 2] = -p[i + 2]
      }
      z = Math.min(z, p[i + 2])
    }
  // Si solo toca la cama con un filo, se hunde menos de medio milímetro para que la primera capa agarre.
  const radios = []
  for (const { puntos: p } of lista) for (let i = 0; i < p.length; i += 3) if (p[i + 2] < z + 0.03) radios.push(Math.hypot(p[i], p[i + 1]))
  const filo = Math.max(...radios) - Math.min(...radios) < 0.4
  const baja = z + (filo ? 0.45 : 0)
  for (const { puntos: p } of lista) for (let i = 2; i < p.length; i += 3) p[i] = Math.max(0, p[i] - baja)
  return mallas
}

/** Todas las piezas de la pantalla, cada una en su postura. Con varios colores, cada franja es una parte.
    `fina`: con la textura completa; false, más ligera; un número, esas columnas y la mitad de renglones. */
export function piezas(d, { fina = true } = {}) {
  const plan = planea(d)
  const letra = (k) => (plan.piezas.length > 1 ? 'pieza-' + 'abcdefgh'[k] : 'pantalla')
  const rayas = franjas(d)
  const nv = renglones(d, fina)
  const alto = silueta(d, 200).y1 - silueta(d, 200).y0
  return plan.piezas.map((p, k) => {
    const cuerpoEntero = () => enCama(cuerpo(d, plan, k, { fina }), p.volteada)
    if (p.colores.length === 1) return { nombre: letra(k), plan: p, partes: [{ color: p.colores[0], malla: cuerpoEntero() }] }
    // Parte los renglones en tramos del mismo color; un tramo es un cuerpo cerrado
    const c = silueta(d, nv)
    const colorEn = (y) => (rayas.find((f) => y < f.hasta * alto) || rayas[rayas.length - 1]).color
    const partes = []
    const a = Math.round(p.desde * nv)
    const b = Math.round(p.hasta * nv)
    let desde = a
    let color = colorEn((c.y[a] + c.y[a + 1]) / 2 - c.y0)
    const cierra = (hasta) => {
      if (hasta - desde < 1) return
      partes.push({ color, malla: cuerpo(d, plan, k, { fina, corte: [desde, hasta] }) })
    }
    for (let j = a + 1; j < b; j++) {
      const q = colorEn((c.y[j] + c.y[j + 1]) / 2 - c.y0)
      if (q !== color) {
        cierra(j)
        desde = j
        color = q
      }
    }
    cierra(b)
    enCama(partes.map((x) => x.malla), p.volteada)
    return { nombre: letra(k), plan: p, partes }
  })
}

/** El anillo escondido que une dos piezas: entra apretado en las dos. */
export function anilloDeUnion(d, k) {
  const plan = planea(d)
  const u = plan.uniones[k]
  const nu = 180
  const nv = 200
  const j = Math.round(u.en * nv)
  const grosor = 1.6
  const capa = (hunde) => {
    const m = superficie(d, { nu, nv, hunde })
    return anillo(m, j, nu)
  }
  const pon = (a, z) => a.map((v, i) => (i % 3 === 2 ? z : v))
  const f = capa(plan.pared + 0.15)
  const g = capa(plan.pared + 0.15 + grosor)
  const chaflan = capa(plan.pared + 0.65)
  return enCama(cose([pon(chaflan, 0), pon(f, 0.8), pon(f, 11.2), pon(chaflan, 12), pon(g, 12), pon(g, 0)], nu, true))
}

/** El piso cuando va aparte: un plato con ceja que se pega por dentro del pie. */
export function pisoAparte(d) {
  const { piso, pared } = planea(d)
  const nu = 180
  const capa = (hunde) => anillo(superficie(d, { nu, nv: 200, hunde }), 0, nu)
  const pon = (a, z) => a.map((v, i) => (i % 3 === 2 ? z : v))
  const f = capa(pared + 0.15)
  const g = capa(pared + 1.75)
  return enCama(cose([pon(f, 0), pon(f, 6), pon(g, 6), pon(g, piso.alto), borde(g, piso.hoyo, piso.alto), borde(g, piso.hoyo, 0)], nu, true))
}

/** Un perfil que da la vuelta de `a0` a `a1`: entero, o una rebanada con sus tapas. */
function torno(perfil, a0 = 0, a1 = TAU, pasos = 128, forma = null) {
  const entero = Math.abs(a1 - a0 - TAU) < 1e-6
  const P = []
  const C = []
  const n = perfil.length
  const m = entero ? pasos : pasos + 1
  for (let i = 0; i < m; i++) {
    const u = a0 + ((a1 - a0) * i) / pasos
    for (const [r, z, fija] of perfil) {
      const k = forma && !fija ? forma(u, z) : 1
      P.push(r * k * Math.cos(u), r * k * Math.sin(u), z)
    }
  }
  for (let i = 0; i < (entero ? m : m - 1); i++) {
    const a = i * n
    const b = ((i + 1) % m) * n
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n
      C.push(a + j, b + j, b + k, a + j, b + k, a + k)
    }
  }
  if (!entero)
    // las dos tapas, en abanico desde el último punto: es el rincón, y desde ahí se ve todo el perfil
    for (const i of [0, m - 1])
      for (let j = 0; j < n - 2; j++) C.push(i * n + n - 1, i * n + j + (i ? 1 : 0), i * n + j + (i ? 0 : 1))
  return derecho({ puntos: Float32Array.from(P), caras: Uint32Array.from(C) })
}

/** La base: hueca para el contrapeso, con hoyo para el socket y salida para el cable.
    Sale de cabeza, como se imprime: con el techo en la cama no hay nada en el aire, y las patas crecen hacia arriba. */
export function base(d, { agujero = 2 * hoyoDe(d), cable = 7 } = {}) {
  const plan = planea(d)
  const R = plan.base.radio
  const H = ALTO_BASE[d.base]
  const a = agujero / 2
  const w = 2.4
  const cuadrada = (u, z) => (1.02 / Math.pow(Math.pow(Math.abs(Math.cos(u)), 4.5) + Math.pow(Math.abs(Math.sin(u)), 4.5), 1 / 4.5)) * 0.93 * (1 - 0.05 * Math.pow(Math.abs((z / H) * 2 - 1), 7))
  const forma = d.base === 'bloque' ? cuadrada : null
  const g = (cable + 3) / R / 2 // media rebanada por donde sale el cable
  const cuerpos = []
  const vaso = (r0, r1, alto, z0 = 0) => {
    // pared y techo con hoyo; por abajo va abierta
    const entera = [[r0 - w, z0], [r0, z0], [r1, alto], [a, alto, 1], [a, alto - 3, 1], [r1 - w, alto - 3]]
    const ranura = [[r0 - w, z0 + cable], [r0 - (r0 - r1) * (cable / alto), z0 + cable], [r1, alto], [a, alto, 1], [a, alto - 3, 1], [r1 - w, alto - 3]]
    cuerpos.push(torno(entera, g, TAU - g, 140, forma), torno(ranura, -g, g, 6, forma))
  }
  if (d.base === 'disco') cuerpos.push(torno([[a, 0], [R * 0.96, 0], [R, 1.4], [R, H - 1], [R * 0.97, H], [a, H]]))
  else if (d.base === 'cono') vaso(R * 0.65, R * 0.56, H)
  else if (d.base === 'patas') {
    cuerpos.push(torno([[a, H - 5], [R * 0.9, H - 5], [R * 0.92, H], [a, H]]))
    for (let i = 0; i < 3; i++) {
      cuerpos.push(pata(R, H, (i / 3) * TAU + 0.35))
    }
  } else vaso(R * 0.95, R * 0.95, H)
  return enCama(cuerpos, true)
}
function pata(R, H, u) {
  const n = 24
  const A = []
  for (let j = 0; j <= 10; j++) {
    const v = j / 10
    const r = 3.2 + 4 * v
    const cx = Math.cos(u) * R * (1.05 - 0.33 * v)
    const cy = Math.sin(u) * R * (1.05 - 0.33 * v)
    const a = []
    for (let i = 0; i < n; i++) a.push(cx + r * Math.cos((i / n) * TAU), cy + r * Math.sin((i / n) * TAU), v * (H - 4.5))
    A.push(a)
  }
  return cose(A, n, false)
}

// ── Escribir ────────────────────────────────────────────────────────────────────────────────
/** STL binario. Acepta una malla o varias juntas. */
export function stl(mallas, titulo = 'Skullcat Studio') {
  const lista = Array.isArray(mallas) ? mallas : [mallas]
  const n = lista.reduce((s, m) => s + m.caras.length / 3, 0)
  const buf = new ArrayBuffer(84 + n * 50)
  const w = new DataView(buf)
  for (let i = 0; i < Math.min(80, titulo.length); i++) w.setUint8(i, titulo.charCodeAt(i) & 127)
  w.setUint32(80, n, true)
  let o = 84
  for (const { puntos: p, caras: c } of lista)
    for (let t = 0; t < c.length; t += 3) {
      const [a, b, e] = [c[t] * 3, c[t + 1] * 3, c[t + 2] * 3]
      const [ux, uy, uz] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]]
      const [vx, vy, vz] = [p[e] - p[a], p[e + 1] - p[a + 1], p[e + 2] - p[a + 2]]
      const N = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
      const l = Math.hypot(...N) || 1
      for (const x of N) {
        w.setFloat32(o, x / l, true)
        o += 4
      }
      for (const q of [a, b, e])
        for (let k = 0; k < 3; k++) {
          w.setFloat32(o, p[q + k], true)
          o += 4
        }
      o += 2
    }
  return new Uint8Array(buf)
}

const TABLA = (() => {
  const t = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[i] = c >>> 0
  }
  return t
})()
const crc = (b) => {
  let c = 0xffffffff
  for (let i = 0; i < b.length; i++) c = TABLA[(c ^ b[i]) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
/** Un zip sin comprimir: [{ nombre, datos, modo? }] → bytes. `modo`: los permisos en Mac y Linux, para lo que se abre con doble clic. */
export function zip(archivos) {
  const texto = new TextEncoder()
  const partes = []
  const indice = []
  let o = 0
  for (const { nombre, datos, modo } of archivos) {
    const n = texto.encode(nombre)
    const b = typeof datos === 'string' ? texto.encode(datos) : datos
    const s = crc(b)
    const cab = new DataView(new ArrayBuffer(30))
    cab.setUint32(0, 0x04034b50, true)
    cab.setUint16(4, 20, true)
    cab.setUint16(6, 0x800, true)
    cab.setUint16(12, 0x5d21, true)
    cab.setUint32(14, s, true)
    cab.setUint32(18, b.length, true)
    cab.setUint32(22, b.length, true)
    cab.setUint16(26, n.length, true)
    partes.push(new Uint8Array(cab.buffer), n, b)
    const c = new DataView(new ArrayBuffer(46))
    c.setUint32(0, 0x02014b50, true)
    c.setUint16(4, 20, true)
    c.setUint16(6, 20, true)
    c.setUint16(8, 0x800, true)
    c.setUint16(14, 0x5d21, true)
    c.setUint32(16, s, true)
    c.setUint32(20, b.length, true)
    c.setUint32(24, b.length, true)
    c.setUint16(28, n.length, true)
    c.setUint32(42, o, true)
    if (modo) {
      c.setUint16(4, 0x0314, true)
      c.setUint32(38, ((0o100000 | modo) << 16) >>> 0, true)
    }
    indice.push(new Uint8Array(c.buffer), n)
    o += 30 + n.length + b.length
  }
  const fin = new DataView(new ArrayBuffer(22))
  fin.setUint32(0, 0x06054b50, true)
  fin.setUint16(8, archivos.length, true)
  fin.setUint16(10, archivos.length, true)
  fin.setUint32(12, indice.reduce((s, x) => s + x.length, 0), true)
  fin.setUint32(16, o, true)
  return junta([...partes, ...indice, new Uint8Array(fin.buffer)])
}
function junta(l) {
  const r = new Uint8Array(l.reduce((s, x) => s + x.length, 0))
  let o = 0
  for (const x of l) {
    r.set(x, o)
    o += x.length
  }
  return r
}

/** Un 3MF con cada pieza acomodada y cada color como parte aparte, para abrirlo en el laminador. */
export function tresMF(d, { nombre = 'Lámpara', fina = true } = {}) {
  const P = piezas(d, { fina })
  const colores = [...new Set(d.colores)]
  const escapa = (t) => String(t).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c])
  const objetos = []
  const ponen = []
  let id = 2
  let x = 0
  const f = (v) => +v.toFixed(3)
  for (const pieza of P) {
    const ids = pieza.partes.map(({ color, malla }) => {
      const v = []
      const t = []
      for (let i = 0; i < malla.puntos.length; i += 3) v.push(`<vertex x="${f(malla.puntos[i])}" y="${f(malla.puntos[i + 1])}" z="${f(malla.puntos[i + 2])}"/>`)
      for (let i = 0; i < malla.caras.length; i += 3) t.push(`<triangle v1="${malla.caras[i]}" v2="${malla.caras[i + 1]}" v3="${malla.caras[i + 2]}"/>`)
      objetos.push(`<object id="${id}" type="model" name="${escapa(pieza.nombre + ' ' + colorDe(color).nombre)}" pid="1" pindex="${colores.indexOf(color)}"><mesh><vertices>${v.join('')}</vertices><triangles>${t.join('')}</triangles></mesh></object>`)
      return id++
    })
    objetos.push(`<object id="${id}" type="model" name="${escapa(pieza.nombre)}"><components>${ids.map((i) => `<component objectid="${i}"/>`).join('')}</components></object>`)
    const r = pieza.plan.ancho / 2 + 4
    x += r
    ponen.push(`<item objectid="${id}" transform="1 0 0 0 1 0 0 0 1 ${f(x)} 128 0"/>`)
    x += r
    id++
  }
  const modelo = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="es-MX" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Title">${escapa(nombre)}</metadata><metadata name="Designer">Skullcat Studio</metadata><metadata name="Description">${codifica(d)}</metadata><resources><basematerials id="1">${colores.map((c) => `<base name="${colorDe(c).nombre}" displaycolor="${colorDe(c).plastico.toUpperCase()}FF"/>`).join('')}</basematerials>${objetos.join('')}</resources><build>${ponen.join('')}</build></model>`
  return zip([
    { nombre: '[Content_Types].xml', datos: '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>' },
    { nombre: '_rels/.rels', datos: '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>' },
    { nombre: '3D/3dmodel.model', datos: modelo },
  ])
}

/** Todo lo de un pedido en un zip: cada pieza en STL, la pantalla también en 3MF, la base, los anillos y una hoja de taller. */
export function paquete(d, { nombre = 'Lámpara', folio = '', extra = '' } = {}) {
  const plan = planea(d)
  const P = piezas(d)
  const a = []
  const pre = folio ? folio + '-' : ''
  for (const p of P)
    p.partes.forEach((q, i) => a.push({ nombre: `${pre}${p.nombre}${p.partes.length > 1 ? `-${i + 1}` : ''}-${q.color}.stl`, datos: stl(q.malla, codifica(d).slice(0, 78)) }))
  plan.uniones.forEach((_, i) => a.push({ nombre: `${pre}anillo-${i + 1}.stl`, datos: stl(anilloDeUnion(d, i)) }))
  if (plan.piso?.aparte) a.push({ nombre: `${pre}piso.stl`, datos: stl(pisoAparte(d)) })
  a.push({ nombre: `${pre}base-${d.base}.stl`, datos: stl(base(d)) })
  a.push({ nombre: `${pre}pantalla.3mf`, datos: tresMF(d, { nombre }) })
  a.push({ nombre: `${pre}hoja-de-taller.txt`, datos: hoja(d, { nombre, folio, extra }) })
  return zip(a)
}

/** Lo que hay que saber para imprimirla y armarla, en texto. */
export function hoja(d, { nombre = 'Lámpara', folio = '', extra = '' } = {}) {
  const plan = planea(d)
  const h = (s) => `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min`
  const L = [
    `${nombre}${folio ? `  (${folio})` : ''}`,
    codifica(d),
    '',
    plan.modo === 'florero' ? 'Modo florero: una sola pared de 0.8 mm y seis capas de piso, de 0.2.' : `Dos líneas de ${plan.pared / 2} mm, una por afuera y otra por adentro (en el laminador, una pared), seis capas de fondo y sin relleno.`,
    `Color: ${[...new Set(d.colores)].map((c) => colorDe(c).nombre).join(', ')}${plan.cambios ? `, ${plan.cambios} cambios` : ''}.`,
    ...(diceGrabado(d) ? [`Grabado: ${diceGrabado(d)}.`] : []),
    `Foco: ${plan.foco.nombre}${plan.foco.sube > 12 ? `, a ${Math.round(plan.foco.sube)} mm de la base` : ''}.`,
    `Plástico: ${Math.round(plan.gramos)} g la pantalla y ${Math.round(plan.base.gramos)} g la base.`,
    `Tiempo calculado: ${h(plan.segundos)} la pantalla y ${h(plan.base.segundos)} la base.`,
    'La base va con dos paredes, tres capas de fondo y de tapa y 12 % de relleno. Ya viene de cabeza, así se imprime.',
    '',
    ...plan.piezas.map((p, k) => `${plan.piezas.length > 1 ? 'Pieza ' + 'ABCDEFGH'[k] : 'Pantalla'}: ${Math.round(p.ancho)} mm de ancho, ${Math.round(p.alto)} de alto, capa de ${p.capaFina === 0.2 ? '0.2' : `${p.capaFina} a 0.2`} mm${p.volteada ? ', va de cabeza' : ''}${p.soporte ? ', con soporte por dentro' : ''}. ${h(p.segundos)}.`),
    ...(plan.piso ? ['', plan.piso.hoyo === 20 ? 'Cómo se arma: el socket pasa por el hoyo de 40 mm de la pantalla y de la base, y su rosca las aprieta juntas.' : 'Cómo se arma: el pie es más angosto que un socket. La pantalla y la base llevan hoyo de 11 mm para un niple con tuerca.', ...(plan.piso.aparte ? ['El piso va aparte, se pega por dentro del pie.'] : [])] : []),
    ...(plan.uniones.length ? ['', `Se unen con ${plan.uniones.length === 1 ? 'un anillo' : plan.uniones.length + ' anillos'} por dentro y una gota de pegamento.`] : []),
    ...(plan.avisos.length ? ['', ...plan.avisos] : []),
    ...(extra ? ['', extra] : []),
  ]
  return L.join('\n') + '\n'
}
export { suave }
