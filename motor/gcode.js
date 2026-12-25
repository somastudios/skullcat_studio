/* El archivo de la impresora, escrito aquí mismo
   Un laminador sirve para cualquier figura. Una lámpara siempre es lo mismo: un piso, una sola línea que sube dando vueltas y una base
   redonda. Con eso alcanza para escribirle directo a la Centauri 2: sale en un segundo, sin instalar nada, y una de varios colores va
   en una sola pared, cosa que un laminador no sabe hacer.
   El arranque, el final, el cambio de rollo y los números de cada material son los oficiales de Elegoo (perfil C2 del 16 de enero de 2026).
   En pruebas/gcode.mjs se compara contra su laminador: mismo camino, mismo plástico, mismo tiempo. */
import { ALTO_BASE, TAU, colorDe, detalle, franjas, hoyoDe, mezcla, silueta, suave, superficie, tope } from './lampara.js'
import { planea } from './plan.js'
import { codifica } from './codigo.js'

const CAMA = 256
const CAPA = 0.2
const HILO = Math.PI * 0.875 ** 2 // lo que mide de grueso el filamento, en mm²
const FLUJO = 0.97 // el que usa Elegoo en esta impresora, además del de cada material
/** Lo que ocupa una línea de ese ancho: es un rectángulo con las orillas redondas. */
const cuerpo = (ancho, alto = CAPA) => (ancho - alto) * alto + (Math.PI * alto * alto) / 4

/** Elegoo PETG Translucent y PLA Translucent. `aire`: del ventilador, tranquilo y a todo. `minimo`: segundos que tarda por lo menos una capa. */
export const MATERIALES = {
  PETG: { boquilla: 255, caliente: 270, cama: 70, aire: [10, 35], lento: 30, minimo: 12, piso: 10, vuela: 90, desde: 0.1, sinAire: 3, flujo: 0.98, caudal: 10, presion: 0.052, densidad: 1.25 },
  PLA: { boquilla: 220, caliente: 240, cama: 60, aire: [100, 100], lento: 80, minimo: 8, piso: 20, vuela: 100, desde: 0.5, sinAire: 1, flujo: 0.98, caudal: 15, presion: 0.04, densidad: 1.25 },
}

/** ¿Esta pieza se puede escribir directo? Lo que va en varias piezas o con soporte por dentro sigue necesitando laminador. */
export const directo = (d, nombre = 'Pantalla') => /^Base/.test(nombre) || planea(d).modo === 'florero'

// ── El camino ───────────────────────────────────────────────────────────────────────────────
/** Por dónde va la boquilla. Se guarda en números y al final se vuelve texto: así se sabe cuánto tarda antes de escribirlo. */
class Camino {
  constructor(m) {
    Object.assign(this, { m, X: [], Y: [], Z: [], E: [], V: [], A: [], dichos: new Map(), x: -46, y: -129.2, z: 0.5, a: 5000, mm: 0, jalado: 0, capas: 0 }) // empieza donde lo deja la purga
  }
  di(...lineas) {
    const i = this.X.length
    this.dichos.set(i, [...(this.dichos.get(i) || []), ...lineas])
  }
  mueve(x, y, z, e, v) {
    this.X.push((this.x = x))
    this.Y.push((this.y = y))
    this.Z.push((this.z = z))
    this.E.push(e)
    this.V.push(v)
    this.A.push(this.a)
    this.mm += e
  }
  /** Una línea de plástico. `area`: lo que mide de grueso, en mm². */
  raya(x, y, area, v, z = this.z) {
    if (this.jalado) this.suelta()
    const l = Math.hypot(x - this.x, y - this.y)
    if (l < 0.004) return
    this.mueve(x, y, z, (l * area * FLUJO * this.m.flujo) / HILO, area > 0 ? Math.min(v, this.m.caudal / area) : v)
  }
  jala(n = 0.8) {
    if (this.jalado) return
    this.jalado = n
    this.mueve(this.x, this.y, this.z, -n, 30)
  }
  suelta() {
    const n = this.jalado
    this.jalado = 0
    this.mueve(this.x, this.y, this.z, n, 30)
  }
  /** Se va a otro lado sin tirar plástico. Si está lejos, jala el filamento y pasa por encima. */
  va(x, y, z = this.z) {
    const l = Math.hypot(x - this.x, y - this.y)
    if (l < 1.2 && Math.abs(z - this.z) < CAPA * 1.5) return void (l > 0.004 || z !== this.z ? this.mueve(x, y, z, 0, 120) : 0)
    this.jala()
    const a = Math.max(z, this.z) + 0.4
    this.mueve(this.x, this.y, a, 0, 20)
    this.mueve(x, y, a, 0, 300)
    this.mueve(x, y, z, 0, 20)
  }
  /** Una vuelta cerrada, empezando en el punto más cercano a donde está. */
  lazo(P, area, v) {
    let k = 0
    let cerca = Infinity
    P.forEach(([x, y], i) => {
      const l = Math.hypot(x - this.x, y - this.y)
      if (l < cerca) (cerca = l), (k = i)
    })
    this.va(P[k][0], P[k][1])
    for (let i = 1; i <= P.length; i++) this.raya(...P[(k + i) % P.length], area, v)
  }
  tramo(P, area, v) {
    this.va(P[0][0], P[0][1])
    for (let i = 1; i < P.length; i++) this.raya(P[i][0], P[i][1], area, v)
  }
}

/** Cuánto tarda cada movimiento, frenando en las esquinas como lo hace la impresora. */
function cronometra(c) {
  const n = c.X.length
  const T = new Float64Array(n)
  const L = new Float64Array(n)
  const J = new Float64Array(n + 1) // a qué velocidad se entra a cada movimiento
  let [x, y, z] = [-46, -129.2, 0.5]
  let [ux, uy, uz] = [0, 0, 0]
  for (let i = 0; i < n; i++) {
    const [dx, dy, dz] = [c.X[i] - x, c.Y[i] - y, c.Z[i] - z]
    const l = (L[i] = Math.hypot(dx, dy, dz))
    ;[x, y, z] = [c.X[i], c.Y[i], c.Z[i]]
    if (l < 1e-6) {
      T[i] = Math.abs(c.E[i]) / 30
      ;[ux, uy, uz] = [0, 0, 0]
      continue
    }
    const [vx, vy, vz] = [dx / l, dy / l, dz / l]
    // el brinco de velocidad que aguanta en una esquina: 9 mm/s
    const g = Math.hypot(vx - ux, vy - uy, vz - uz)
    J[i] = ux || uy || uz ? Math.min(c.V[i], c.V[i - 1], g > 1e-6 ? 9 / g : Infinity) : 0
    ;[ux, uy, uz] = [vx, vy, vz]
  }
  for (let i = n - 1; i >= 0; i--) if (L[i] > 1e-6) J[i] = Math.min(J[i], Math.sqrt(J[i + 1] ** 2 + 2 * c.A[i] * L[i]))
  for (let i = 0; i < n; i++) {
    if (L[i] < 1e-6) continue
    const [a, v0, l] = [c.A[i], J[i], L[i]]
    const v1 = (J[i + 1] = Math.min(J[i + 1], Math.sqrt(v0 * v0 + 2 * a * l)))
    const v = Math.min(c.V[i], Math.sqrt((2 * a * l + v0 * v0 + v1 * v1) / 2))
    const [s0, s1] = [(v * v - v0 * v0) / (2 * a), (v * v - v1 * v1) / (2 * a)]
    T[i] = (v - v0) / a + (v - v1) / a + Math.max(0, l - s0 - s1) / v
  }
  return T
}

// ── Las figuras ─────────────────────────────────────────────────────────────────────────────
/** Mete un contorno hacia adentro esa distancia. Recibe y regresa [[x, y], …]. */
function mete(P, cuanto) {
  const n = P.length
  let area = 0
  for (let i = 0; i < n; i++) area += P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1]
  const s = (area > 0 ? 1 : -1) * cuanto
  return P.map(([x, y], i) => {
    const [a, b] = [P[(i + 1) % n], P[(i + n - 1) % n]]
    const [tx, ty] = [a[0] - b[0], a[1] - b[1]]
    const l = Math.hypot(tx, ty) || 1
    return [x - (ty / l) * s, y + (tx / l) * s]
  })
}
const circulo = (r, n = Math.max(24, Math.round(r * 2.4))) => Array.from({ length: n }, (_, i) => [r * Math.cos((i / n) * TAU), r * Math.sin((i / n) * TAU)])

/** Rayas que llenan lo que hay entre una orilla y un hoyo redondo al centro, unidas en tramos para levantar la boquilla lo menos posible. */
function relleno(orilla, hoyo, angulo, paso) {
  const [c, s] = [Math.cos(angulo), Math.sin(angulo)]
  const P = orilla.map(([x, y]) => [x * c + y * s, y * c - x * s])
  let [y0, y1] = [Infinity, -Infinity]
  for (const [, y] of P) (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y))
  const listos = []
  let vivos = []
  for (let y = Math.ceil(y0 / paso) * paso + 1e-7; y < y1; y += paso) {
    const cruces = []
    for (let i = 0; i < P.length; i++) {
      const [a, b] = [P[i], P[(i + 1) % P.length]]
      if (a[1] > y !== b[1] > y) cruces.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]))
    }
    cruces.sort((a, b) => a - b)
    const q = Math.abs(y) < hoyo ? Math.sqrt(hoyo * hoyo - y * y) : 0
    const tiras = []
    for (let i = 0; i + 1 < cruces.length; i += 2) {
      const [a, b] = [cruces[i], cruces[i + 1]]
      if (!q || b < -q || a > q) tiras.push([a, b])
      else {
        if (a < -q) tiras.push([a, -q])
        if (b > q) tiras.push([q, b])
      }
    }
    const siguen = []
    for (const [a, b] of tiras) {
      if (b - a < 0.3) continue
      // sigue el tramo que viene pegado, por la punta que le quede cerca. Si las dos quedan lejos, empieza otro: que no cruce por en medio
      const cerca = (w) => Math.min(Math.abs(w.P.at(-1)[0] - a), Math.abs(w.P.at(-1)[0] - b))
      const v = vivos.filter((w) => !w.ya && w.a < b && w.b > a && cerca(w) < Math.max(4, paso * 3)).sort((p, q) => cerca(p) - cerca(q))[0]
      if (v) v.ya = true
      const P = v ? v.P : []
      const alReves = v && Math.abs(v.P.at(-1)[0] - b) < Math.abs(v.P.at(-1)[0] - a)
      P.push(...(alReves ? [[b, y], [a, y]] : [[a, y], [b, y]]))
      siguen.push({ P, a, b })
    }
    for (const v of vivos) if (!v.ya) listos.push(v.P)
    vivos = siguen
  }
  for (const v of vivos) listos.push(v.P)
  return listos.map((t) => t.map(([x, y]) => [x * c - y * s, y * c + x * s]))
}
/** Un piso con hoyo: la orilla, dos vueltas alrededor del hoyo y rayas en medio. */
function plancha(c, orilla, hoyo, k, { ancho = 0.5, orillaAncho = ancho, macizo = true, v = 100 } = {}) {
  const primera = c.z < CAPA * 1.5
  const [lento, medio] = primera ? [25, 50] : [Math.min(v, 100), v]
  const paso = ancho - CAPA * (1 - Math.PI / 4)
  c.lazo(mete(orilla, orillaAncho / 2), cuerpo(orillaAncho), lento)
  for (const n of [0, 1]) c.lazo(circulo(hoyo + ancho / 2 + n * paso), cuerpo(ancho), lento)
  const tramos = relleno(mete(orilla, orillaAncho + ancho / 2 - 0.1), hoyo + ancho * 1.5 + paso - 0.1, k % 2 ? -TAU / 8 : TAU / 8, macizo ? paso : paso / 0.15)
  while (tramos.length) {
    // el que quede más cerca, por la punta que quede más cerca
    let [i, al, cerca] = [0, false, Infinity]
    tramos.forEach((t, j) => {
      for (const [p, r] of [[t[0], false], [t.at(-1), true]]) {
        const l = Math.hypot(p[0] - c.x, p[1] - c.y)
        if (l < cerca) [i, al, cerca] = [j, r, l]
      }
    })
    const [t] = tramos.splice(i, 1)
    c.tramo(al ? t.reverse() : t, paso * CAPA, medio)
  }
}

// ── La pantalla ─────────────────────────────────────────────────────────────────────────────
/** Los renglones de la piel, del pie a la boca, y cómo pedirle su contorno a cualquier altura. */
function pielDe(d) {
  const c = silueta(d, 200)
  const grande = Math.max(...c.r)
  const fina = detalle(d)
  const porDiente = d.textura === 'lisa' ? 0 : tope(Math.round((TAU * grande) / d.densidad / 0.7), 4, 10)
  const pide = fina && Math.ceil((TAU * grande) / fina)
  const nu = porDiente ? d.densidad * Math.max(porDiente, Math.ceil(pide / d.densidad)) : Math.max(320, pide)
  const nv = fina ? tope(Math.round(c.largo / fina), 60, 700) : Math.min(420, Math.max(60, Math.round(c.largo / 1.6)))
  const s = superficie(d, { nu, nv, relieve: true })
  const filas = []
  for (let j = 0; j <= nv; j++) {
    const y = s.pos[j * nu * 3 + 1]
    if (!filas.length || y > filas.at(-1).y + 1e-4) filas.push({ y, j })
    else if (j === nv) filas.at(-1).j = j
  }
  let k = 0
  /** El punto `i` del contorno a esa altura. Las alturas se piden de abajo hacia arriba. */
  const punto = (i, y) => {
    while (k < filas.length - 2 && filas[k + 1].y < y) k++
    while (k > 0 && filas[k].y > y) k--
    const [a, b] = [filas[k], filas[k + 1]]
    let t = tope((y - a.y) / (b.y - a.y), 0, 1)
    if (d.textura === 'tejida') t = suave(t) // cada renglón se queda marcado un poco más, y luego cambia
    const [p, q] = [(a.j * nu + i) * 3, (b.j * nu + i) * 3]
    return [mezcla(s.pos[p], s.pos[q], t), -mezcla(s.pos[p + 2], s.pos[q + 2], t)]
  }
  return { nu, fina, alto: filas.at(-1).y, anillo: (y) => Array.from({ length: nu }, (_, i) => punto(i, y)) }
}

/** Con tanto detalle sobran puntos donde la línea va derecha: se quedan los que la mueven más de una centésima de milímetro. */
function losQueCuentan(P, fijo) {
  const n = P.length - 1
  const si = new Uint8Array(n + 1)
  si[0] = si[n] = 1
  if (fijo) si[fijo] = 1
  let a = 0
  while (a < n) {
    let b = a + 1
    for (let q = a + 2; q <= n && q - a <= 12 && !si[b]; q++) {
      const [dx, dy] = [P[q][0] - P[a][0], P[q][1] - P[a][1]]
      const l = Math.hypot(dx, dy) || 1
      let mal = l > 4
      for (let k = a + 1; k < q && !mal; k++) mal = Math.abs((P[k][0] - P[a][0]) * dy - (P[k][1] - P[a][1]) * dx) / l > 0.012
      if (mal) break
      b = q
    }
    si[b] = 1
    a = b
  }
  return si
}

function pantalla(c, d, colores) {
  const m = c.m
  const plan = planea(d)
  const { nu, fina, alto, anillo } = pielDe(d)
  const ancho = 0.8
  const nPiso = plan.piso ? Math.round(plan.piso.alto / CAPA) : 0
  // cuánto sube en cada vuelta: 0.2, y menos donde la pared se acuesta, para que cada línea descanse en la de abajo
  const finas = plan.piezas[0].capa
  const sube = []
  for (let z = nPiso * CAPA; z < alto - 0.02; z += sube.at(-1)) sube.push(Math.min(CAPA, finas[Math.min(finas.length - 1, Math.floor(z + 0.1))]))
  const ajusta = (alto - nPiso * CAPA) / sube.reduce((a, b) => a + b, 0)
  sube.forEach((h, i) => (sube[i] = h * ajusta))
  const vueltas = sube.length
  c.capas = nPiso + vueltas

  // ── El piso ──
  const pie = anillo(CAPA / 2)
  const angosto = Math.min(...pie.map(([x, y]) => Math.hypot(x, y))) < 40 // con poco pie, una falda de cinco milímetros para que no se despegue
  c.a = 500
  c.nuevaCapa(1)
  // una vuelta por afuera para que el plástico ya venga parejo. Va lisa, siguiendo la forma sin la textura
  const suelto = superficie(d, { nu: 160, nv: 60 }).pos
  const liso = Array.from({ length: 160 }, (_, i) => [suelto[i * 3], -suelto[i * 3 + 2]])
  const sale = d.textura === 'lisa' ? 0 : d.relieve
  for (let k = angosto ? 9 : 0; k >= 0; k--) c.lazo(mete(liso, -(sale + (angosto ? 0.25 + 0.457 * k : 3))), cuerpo(0.5), 25)
  for (let k = 0; k < nPiso; k++) {
    if (k) {
      c.a = 5000
      c.va(c.x, c.y, CAPA * (k + 1))
      c.nuevaCapa(k + 1)
      c.aire(k < m.sinAire ? 0 : m.aire[1])
    }
    plancha(c, anillo(CAPA * (k + 0.5)), plan.piso.hoyo, k, { orillaAncho: ancho })
  }

  // ── La línea que sube ──
  const rayas = franjas(d)
  let color = 0
  let puesto = rayas[0].color
  let antes = mete(anillo(Math.max(0, nPiso * CAPA - CAPA / 2)), ancho / 2)
  c.va(antes[0][0], antes[0][1], nPiso * CAPA + 1e-3)
  let vuela = 0
  let z0 = nPiso * CAPA
  for (let k = 0; k <= vueltas; k++) {
    const ultima = k === vueltas // una vuelta más, ya sin subir, para que la orilla quede pareja
    const [h, abajo] = [ultima ? 0 : sube[k], k ? sube[k - 1] : 0]
    if (!ultima) {
      c.nuevaCapa(nPiso + k + 1, z0 + h, h)
    }
    let sigue = null
    while (!ultima && color < rayas.length - 1 && z0 + h > rayas[color + 1].desde * alto) sigue = rayas[++color].color
    const este = mete(anillo(tope(z0 + (ultima ? -abajo / 2 : h / 2), 0, alto)), ancho / 2)
    // qué tanto de la línea queda en el aire, punto por punto: se mide derecho a la pared, para que el giro no cuente
    let largo = 0
    let cuelgan = 0
    const F = new Float32Array(nu)
    for (let i = 0; i < nu; i++) {
      const [a, b] = [este[(i + 1) % nu], este[(i + nu - 1) % nu]]
      const [tx, ty] = [a[0] - b[0], a[1] - b[1]]
      const l = Math.hypot(tx, ty) || 1
      largo += l / 2
      F[i] = Math.abs((este[i][0] - antes[i][0]) * ty - (este[i][1] - antes[i][1]) * tx) / l / ancho
      if (F[i] > m.desde) cuelgan++
    }
    const calma = Math.max(m.piso, largo / m.minimo)
    const tarda = largo / Math.min(55, calma)
    const normal = mezcla(m.aire[1], m.aire[0], tope((tarda - m.minimo) / (m.lento - m.minimo), 0, 1))
    vuela = cuelgan > nu * 0.1 ? 2 : Math.max(0, vuela - 1) // que no ande prendiendo y apagando en cada vuelta
    c.aire(nPiso + k < m.sinAire ? 0 : vuela ? m.vuela : normal)
    // el cambio de rollo deja un puntito: se hace atrás, por donde sale el cable
    let atras = 0
    if (sigue && sigue !== puesto) for (let i = 1; i < nu; i++) if (este[i][0] - Math.abs(este[i][1]) > este[atras][0] - Math.abs(este[atras][1])) atras = i
    // entre una vuelta y la que sigue el contorno cambia poco a poco
    const va = Array.from({ length: nu + 1 }, (_, i) => [0, 1].map((e) => mezcla(antes[i % nu][e], este[i % nu][e], i / nu)))
    const pasa = fina ? losQueCuentan(va, atras) : null
    for (let i = 1; i <= nu; i++) {
      if (pasa && !pasa[i]) continue
      const j = i % nu
      const t = i / nu
      const [x, y] = va[i]
      const f = F[j]
      const v = f < 0.25 ? 55 : f < 0.5 ? mezcla(55, 50, (f - 0.25) * 4) : f < 0.75 ? mezcla(50, 30, (f - 0.5) * 4) : mezcla(30, 10, tope((f - 0.75) * 4, 0, 1))
      // lo que hay entre esta vuelta y la de abajo. La primera sale del piso y la última se acaba poco a poco
      c.raya(x, y, Math.max(cuerpo(ancho, mezcla(abajo, h, t)), 1e-6), Math.min(v, calma), ultima ? alto : z0 + h * t)
      if (sigue && sigue !== puesto && j === atras) c.cambia(colores.indexOf(sigue), colores.indexOf(puesto), alto), (puesto = sigue)
    }
    antes = este
    z0 += h
  }
}

// ── La base ─────────────────────────────────────────────────────────────────────────────────
/** De cabeza: el techo va en la cama y no hay nada en el aire. Las mismas medidas que `base` en archivos.js. */
function base(c, d) {
  const R = planea(d).base.radio
  const H = ALTO_BASE[d.base]
  const hoyo = hoyoDe(d)
  const n = Math.round(H / CAPA)
  c.capas = n
  const cuadra = (u, z) => (0.93 * 1.02 * (1 - 0.05 * Math.pow(Math.abs((z / H) * 2 - 1), 7))) / Math.pow(Math.pow(Math.abs(Math.cos(u)), 4.5) + Math.pow(Math.abs(Math.sin(u)), 4.5), 1 / 4.5)
  const forma = d.base === 'bloque' ? cuadra : () => 1
  const [r0, r1] = d.base === 'cono' ? [R * 0.65, R * 0.56] : [R * 0.95, R * 0.95]
  const radio = d.base === 'disco' ? (z) => (z < 1.4 ? mezcla(R * 0.96, R, z / 1.4) : z > H - 1 ? mezcla(R, R * 0.97, z - H + 1) : R) : d.base === 'patas' ? (z) => mezcla(R * 0.9, R * 0.92, tope((z - H + 5) / 5, 0, 1)) : (z) => mezcla(r0, r1, z / H)
  const techo = d.base === 'disco' || d.base === 'patas' ? 5 : 3
  const contorno = (z, a = 0, b = TAU, k = Math.round(R * 2.6)) => Array.from({ length: a ? k + 1 : k }, (_, i) => {
    const u = mezcla(a, b, i / k)
    const r = radio(z) * forma(u, z)
    return [r * Math.cos(u), -r * Math.sin(u)]
  })
  const cable = 7
  const abre = (cable + 3) / R / 2 // media rebanada por donde sale el cable
  const capasTecho = Math.round(techo / CAPA)
  let adentro = false
  for (let k = 0; k < n; k++) {
    const zc = CAPA * (k + 0.5)
    const z = H - zc // a qué altura queda ya armada
    c.a = k ? 5000 : 500
    if (k) c.va(c.x, c.y, CAPA * (k + 1))
    c.nuevaCapa(k + 1)
    c.aire(k < c.m.sinAire ? 0 : c.m.aire[1])
    const desde = c.X.length
    if (k < capasTecho) plancha(c, contorno(z), hoyo, k, { macizo: k < 3 || k >= capasTecho - 3, v: 150 })
    if (d.base === 'patas' && zc > 4.5) {
      const v = z / (H - 4.5)
      for (let i = 0; i < 3; i++) {
        const u = -((i / 3) * TAU + 0.35)
        const q = R * (1.05 - 0.33 * v)
        for (let r = 3.2 + 4 * v - 0.24; r > 0.2; r -= 0.48) c.lazo(circulo(r, Math.max(10, Math.round(r * 5))).map(([x, y]) => [x + q * Math.cos(u), y + q * Math.sin(u)]), 0.48 * CAPA, 100)
      }
    } else if (d.base !== 'disco' && d.base !== 'patas' && k >= capasTecho) {
      // la pared son cinco líneas pegadas. Se recorren de ida y de regreso, así no se levanta la boquilla en toda la base
      const abierta = z < cable
      const P = abierta ? contorno(z, abre, TAU - abre) : contorno(z)
      const L = [0, 1, 2, 3, 4].map((j) => (abierta ? P.map(([x, y]) => { const l = Math.hypot(x, y); return [x * (1 - (0.24 + 0.48 * j) / l), y * (1 - (0.24 + 0.48 * j) / l)] }) : mete(P, 0.24 + 0.48 * j)))
      if (adentro) L.reverse()
      L.forEach((l, j) => (abierta ? c.tramo(j % 2 ? [...l].reverse() : l, 0.48 * CAPA, 120) : c.lazo(l, 0.48 * CAPA, 120)))
      adentro = !adentro
    }
    c.pausada(desde)
  }
}

// ── El texto ────────────────────────────────────────────────────────────────────────────────
const n3 = (v) => String(Math.round(v * 1000) / 1000)
const n5 = (v) => String(Math.round(v * 1e5) / 1e5)

/** Un cuadrito con la lámpara prendida, para la pantalla de la impresora. PNG sin comprimir, que lo lee cualquiera. */
function retrato(d, esBase, lado = 144) {
  const c = silueta(d, 120)
  const alto = c.y1 - c.y0
  const ancho = Math.max(...c.r)
  const todo = alto + ALTO_BASE[d.base]
  const e = (lado * 0.84) / Math.max(todo, ancho * 2)
  const rayas = franjas(d)
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const crudo = new Uint8Array((lado * 3 + 1) * lado)
  for (let j = 0; j < lado; j++) {
    const y = (lado * 0.92 - j) / e - ALTO_BASE[d.base]
    let r = 0
    if (y >= 0) for (let k = 0; k < c.y.length - 1; k++) if ((c.y[k] - c.y0 - y) * (c.y[k + 1] - c.y0 - y) <= 0) r = Math.max(r, c.r[k])
    const luz = hex(colorDe((rayas.find((f) => y < f.hasta * alto) || rayas.at(-1)).color).luz)
    for (let i = 0; i < lado; i++) {
      const x = Math.abs((i - lado / 2) / e)
      const o = j * (lado * 3 + 1) + 1 + i * 3
      let p = [26, 15, 10]
      if (y >= 0 && y <= alto && x < r) {
        const f = (esBase ? 0.25 : 1) * (0.5 + 0.5 * Math.sqrt(1 - (x / r) ** 2)) * (0.72 + 0.28 * Math.cos(((y / alto - 0.4) * 1.6 * Math.PI) / 2))
        p = luz.map((v) => v * f)
      } else if (y < 0 && y > -ALTO_BASE[d.base] && x < planea(d).base.radio * (d.base === 'cono' ? 0.6 : 0.95)) p = esBase ? [201, 170, 120] : [70, 48, 34]
      for (let q = 0; q < 3; q++) crudo[o + q] = p[q]
    }
  }
  const tabla = Array.from({ length: 256 }, (_, i) => { let v = i; for (let k = 0; k < 8; k++) v = v & 1 ? 0xedb88320 ^ (v >>> 1) : v >>> 1; return v >>> 0 })
  const crc = (b) => { let v = 0xffffffff; for (const x of b) v = tabla[(v ^ x) & 255] ^ (v >>> 8); return (v ^ 0xffffffff) >>> 0 }
  const be = (v) => [v >>> 24, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]
  const pega = (...l) => { const b = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let o = 0; for (const x of l) b.set(x, o), (o += x.length); return b }
  const caja = (tipo, datos) => { const b = pega([...tipo].map((q) => q.charCodeAt(0)), datos); return pega(be(datos.length), b, be(crc(b))) }
  const z = [[0x78, 1]]
  for (let i = 0; i < crudo.length; i += 65535) {
    const p = crudo.subarray(i, i + 65535)
    z.push([i + 65535 >= crudo.length ? 1 : 0, p.length & 255, p.length >> 8, ~p.length & 255, (~p.length >> 8) & 255], p)
  }
  let [a, b] = [1, 0]
  for (const v of crudo) (a = (a + v) % 65521), (b = (b + a) % 65521)
  return pega([137, 80, 78, 71, 13, 10, 26, 10], caja('IHDR', [...be(lado), ...be(lado), 8, 2, 0, 0, 0]), caja('IDAT', pega(...z, be(((b << 16) | a) >>> 0))), caja('IEND', []))
}
function base64(b) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  let t = ''
  for (let i = 0; i < b.length; i += 3) {
    const v = (b[i] << 16) | ((b[i + 1] || 0) << 8) | (b[i + 2] || 0)
    t += A[v >> 18] + A[(v >> 12) & 63] + (i + 1 < b.length ? A[(v >> 6) & 63] : '=') + (i + 2 < b.length ? A[v & 63] : '=')
  }
  return t
}

const LUMINOSO = (h) => [1, 3, 5].reduce((s, i, k) => s + parseInt(h.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0) / 255

/** Escribe el archivo de una pieza: 'Pantalla' o 'Base'. Regresa el texto, los colores en el orden en que los usa, y cuánto pesa y tarda.
    Si esa lámpara necesita laminador, regresa null. */
export function gcode(d, nombre = 'Pantalla', { material = 'PETG', titulo = '' } = {}) {
  if (!directo(d, nombre)) return null
  const esBase = /^Base/.test(nombre)
  const m = MATERIALES[material] || MATERIALES.PETG
  const colores = esBase ? ['base'] : [...new Set(franjas(d).map((f) => f.color))]
  const c = new Camino(m)
  c.nuevaCapa = (k, z = k * CAPA, h = CAPA) => {
    if (k === 2) c.primera = c.X.length
    c.di(';LAYER_CHANGE', `;Z:${n3(z)}`, `;HEIGHT:${n3(h)}`, 'G92 E0', `M73 L${k}`, `;LAYER:${k}`, `SET_PRINT_STATS_INFO TOTAL_LAYER=${c.capas} CURRENT_LAYER=${k}`)
    if (k < 3) c.di(`SET_VELOCITY_LIMIT ACCEL=${k === 1 ? 500 : 5000}`)
  }
  let sopla = -1
  c.aire = (pct) => {
    const s = Math.round((pct * 255) / 100)
    if (s !== sopla) c.di(`M106 S${(sopla = s)}`)
  }
  /** Una capa chica se enfría poco: se frena toda, hasta que tarde lo que pide el material. */
  c.pausada = (desde) => {
    let t = 0
    for (let i = Math.max(1, desde); i < c.X.length; i++) if (c.E[i] > 0) t += Math.hypot(c.X[i] - c.X[i - 1], c.Y[i] - c.Y[i - 1]) / c.V[i]
    const k = t / m.minimo
    if (k < 1) for (let i = desde; i < c.X.length; i++) if (c.E[i] > 0 && c.V[i] < 299) c.V[i] = Math.max(m.piso, c.V[i] * k)
  }
  let purga = 0
  /** Cambia de rollo a media pared: jala, sube, la impresora corta y purga sola, y regresa al mismo punto. */
  c.cambia = (nuevo, viejo, alto) => {
    const [x, y, z] = [c.x, c.y, c.z]
    const claro = Math.max(0, LUMINOSO(colorDe(colores[nuevo]).plastico) - LUMINOSO(colorDe(colores[viejo]).plastico))
    const l = Math.round(100 + 160 * claro) // de oscuro a claro cuesta más limpiarla
    purga += l
    c.jala(2)
    c.mueve(x, y, Math.min(alto + 3, CAMA + 0.5), 0, 20)
    c.di('M106 S0', 'M106 P2 S0', `M6211 T${nuevo} L${l} M249 N249 Q${m.boquilla} R${m.caliente} S${m.boquilla}`, `T${nuevo}`, `M106 S${Math.max(0, sopla)}`, `SET_PRESSURE_ADVANCE ADVANCE=${m.presion}`)
    c.cambios = (c.cambios || 0) + 1
    c.mueve(x, y, Math.min(alto + 3, CAMA + 0.5), 0, 300)
    c.mueve(x, y, z, 0, 20)
  }
  c.jala()
  c.mueve(c.x, c.y, CAPA + 0.4, 0, 20)
  c.z = CAPA
  if (esBase) base(c, d)
  else pantalla(c, d, colores)
  c.jala()

  // ── Cuánto tarda, y a qué tanto va en cada momento ──
  const T = cronometra(c)
  let total = (c.cambios || 0) * 95 // sin contar los minutos de calentar y medir la cama
  for (const t of T) total += t
  const alto = c.Z.reduce((a, z, i) => (c.E[i] > 0 ? Math.max(a, z) : a), 0)
  // lo que ocupa la primera capa, para que la impresora mida nomás ese pedazo de cama
  const caja = [Infinity, Infinity, -Infinity, -Infinity]
  for (let i = 0; i < (c.primera || c.X.length); i++) if (c.E[i] > 0) (caja[0] = Math.min(caja[0], c.X[i])), (caja[1] = Math.min(caja[1], c.Y[i])), (caja[2] = Math.max(caja[2], c.X[i])), (caja[3] = Math.max(caja[3], c.Y[i]))
  const O = CAMA / 2
  const mide = [0, 1].map((k) => tope(Math.ceil((caja[k + 2] - caja[k]) / 20) + 1, 4, 12))
  const gramos = ((c.mm * HILO) / 1000) * m.densidad
  const min = (s) => Math.max(0, Math.round(s / 60))
  const t = []
  const di = (...l) => t.push(...l)
  di('; HEADER_BLOCK_START', '; generated by Skullcat Studio', `; total layer number: ${c.capas}`, `; filament_density: ${colores.map(() => m.densidad)}`, `; filament_diameter: ${colores.map(() => 1.75)}`, `; max_z_height: ${alto.toFixed(2)}`, `; filament: ${colores.map((_, i) => i + 1)}`, '; HEADER_BLOCK_END', '')
  const foto = base64(retrato(d, esBase))
  di('; THUMBNAIL_BLOCK_START', '', ';', `; thumbnail begin 144x144 ${foto.length}`, ...(foto.match(/.{1,78}/g) || []).map((q) => '; ' + q), '; thumbnail end', '; THUMBNAIL_BLOCK_END', '')
  di(`; ${titulo || 'Lámpara'}, ${nombre}`, `; ${codifica(d)}`, '', '; EXECUTABLE_BLOCK_START', `M73 P0 R${min(total)}`, 'M106 S0', 'M106 P2 S0')
  di('G90', 'M104 S140', `M140 S${m.cama}`, `M190 S${m.cama} A`, 'M106 S0',
    `BED_MESH_CALIBRATE mesh_min=${n3(Math.max(5, caja[0] + O))},${n3(Math.max(5, caja[1] + O))} mesh_max=${n3(Math.min(CAMA - 5, caja[2] + O))},${n3(Math.min(CAMA - 5, caja[3] + O))} ALGORITHM=${Math.min(...mide) < 4 ? 'lagrange' : 'bicubic'} PROBE_COUNT=${mide} ADAPTIVE=0 ADAPTIVE_MARGIN=0 FROM_SLICER=1`,
    'M204 S5000', 'G28', `M109 S${m.boquilla}`, `M6211 A1 L200 T0 Q${m.boquilla} R${m.boquilla} S${m.boquilla}`, 'T0',
    'G180 S7', `G1 X${O - 1} Y-1.2 F20000`, 'G1 Z0.5 F900', `M109 S${m.boquilla}`, 'M83', 'G92 E0', `G1 E6 F${Math.round(tope((m.caudal * 30) / 2.5043, 120, 1200))}`, 'M106 S200', `G1 X${O - 41} E20 F1200`, 'G1 F6000', `G1 X${O - 46} E0.8`, 'M106 S0', 'G180 S8', 'G1 F20000', 'G92 E0',
    `SET_PRINT_STATS_INFO TOTAL_LAYER=${c.capas} CURRENT_LAYER=0`, `;LAYER_COUNT:${c.capas}`, ';LAYER:0', 'G90', 'G21', 'M83', `SET_PRESSURE_ADVANCE ADVANCE=${m.presion}`, 'M106 P2 S0')
  let [x, y, z, f, va, dicho] = [NaN, NaN, NaN, NaN, 0, 0]
  for (let i = 0; i < c.X.length; i++) {
    const q = c.dichos.get(i)
    if (q) for (const l of q) {
      if (/^M6211/.test(l)) va += 95
      if (/^T\d/.test(l)) x = y = z = f = NaN // la impresora se fue a purgar: hay que decirle otra vez a dónde
      t.push(l)
    }
    va += T[i]
    const pct = Math.min(99, Math.floor((va / total) * 100))
    if (pct > dicho) t.push(`M73 P${(dicho = pct)} R${min(total - va)}`)
    const [X, Y, Z] = [n3(c.X[i] + O), n3(c.Y[i] + O), n3(c.Z[i])]
    let l = 'G1'
    if (X !== x) l += ` X${(x = X)}`
    if (Y !== y) l += ` Y${(y = Y)}`
    if (Z !== z) l += ` Z${(z = Z)}`
    if (c.E[i]) l += ` E${n5(c.E[i])}`
    const F = String(Math.round(c.V[i] * 30) * 2) // de dos en dos: cambiarla en cada punto no sirve de nada
    if (F !== f) l += ` F${(f = F)}`
    if (l !== 'G1') t.push(l)
  }
  di('M106 S0', 'M106 P2 S0', 'M140 S0', 'M83', 'G92 E0', 'G1 E-1.5 F1800', `G2 I0 J1 Z${n3(alto + 0.5)} F3000`, 'M106 S0', 'M106 P2 S0', 'G90', `G1 Z${n3(alto > 75 ? Math.min(alto + 5, CAMA + 0.5) : 80)} F20000`, 'G180 S9', 'M104 S0', 'M84', 'M73 P100 R0', '; EXECUTABLE_BLOCK_END', '')
  const h = (s) => `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m ${Math.round(s % 60)}s`
  di(`; filament used [mm] = ${c.mm.toFixed(2)}`, `; filament used [cm3] = ${((c.mm * HILO) / 1000).toFixed(2)}`, `; filament used [g] = ${gramos.toFixed(2)}`, `; total filament used [g] = ${gramos.toFixed(2)}`, `; total layers count = ${c.capas}`, `; estimated printing time (normal mode) = ${h(total)}`, '')
  di('; CONFIG_BLOCK_START', '; printer_model = Elegoo Centauri 2', '; printer_settings_id = Elegoo Centauri 2 0.4 nozzle', '; nozzle_diameter = 0.4', `; layer_height = ${CAPA}`, `; initial_layer_print_height = ${CAPA}`, `; filament_type = ${colores.map(() => material).join(';')}`, `; filament_colour = ${colores.map((k) => (k === 'base' ? '#2A160B' : colorDe(k).plastico.toUpperCase())).join(';')}`, `; nozzle_temperature = ${colores.map(() => m.boquilla)}`, `; textured_plate_temp = ${colores.map(() => m.cama)}`, '; curr_bed_type = Textured PEI Plate', `; spiral_mode = ${esBase ? 0 : 1}`, '; CONFIG_BLOCK_END', '')
  return { texto: t.join('\n'), colores, capas: c.capas, segundos: total, gramos, purga: ((purga * HILO) / 1000) * m.densidad, material: MATERIALES[material] ? material : 'PETG' }
}
