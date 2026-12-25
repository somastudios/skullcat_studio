/* El plan de impresión
   La forma no se corrige: se resuelve cómo imprimirla. En este orden:
     1. capas más finas donde la pared cuelga
     2. un foco más delgado, o subirlo a donde quepa
     3. partirla donde menos se ve y voltear cada pieza a su mejor postura
     4. soporte por dentro, donde no se nota
     5. contrapeso en la base si se ladea
   Nada de eso le quita un milímetro al dibujo. */
import { ALTO_BASE, TAU, TOPES, alcance, cambiosDeColor, cuelloDe, elMayor, franjas, hoyoDe, loParada, radioBase, sanea, superficie, tope, texturaEn } from './lampara.js'

/** Focos con los que se puede armar, del preferido al que cabe en cualquier lado. Editables en Ajustes. */
export const FOCOS = [
  { id: 'bulbo', nombre: 'Bulbo LED de 60 mm', radio: 30, alto: 108, holgura: 10 },
  { id: 'globo', nombre: 'Globo LED de 45 mm', radio: 23, alto: 80, holgura: 9 },
  { id: 'tubo', nombre: 'Tubular LED de 30 mm', radio: 15, alto: 120, holgura: 7 },
  { id: 'tira', nombre: 'Tira LED en tubo de 16 mm', radio: 8, alto: 70, holgura: 4 },
]

/** De ejemplo hasta que el estudio ponga los suyos en Ajustes. Centavos. */
export const TARIFAS = {
  tamanos: [
    { id: 'chica', nombre: 'Chica', hasta: 150, centavos: 45000 },
    { id: 'mediana', nombre: 'Mediana', hasta: 190, centavos: 55000 },
    { id: 'grande', nombre: 'Grande', hasta: 999, centavos: 65000 },
  ],
  colorExtra: 5000,
}

/** Lo que cuesta hacer una, para saber cuánto deja. También de ejemplo. */
export const COSTOS = { kiloFilamento: 38000, horaMaquina: 600, foco: 4500, electrico: 6500, empaque: 3500, manoDeObra: 5000, merma: 0.08 }

const NU = 72
const NV = 200
const planes = new WeakMap()

/** Qué tan difícil es cada tramo de la pared. */
function analiza(d, T) {
  const { pos, silueta: c } = superficie(d, { nu: NU, nv: NV })
  const vuelo = new Float64Array(NV) // milímetros que se sale una capa por cada milímetro que sube
  const vuelta = new Float64Array(NV) // lo que recorre la boquilla en ese anillo
  const radio = new Float64Array(NV)
  const fila = new Float64Array(NU)
  for (let j = 0; j < NV; j++) {
    const dy = Math.max(1e-4, Math.abs(c.y[j + 1] - c.y[j]))
    let largo = 0
    let lejos = 0
    for (let i = 0; i < NU; i++) {
      const k = (j * NU + i) * 3
      const m = k + NU * 3
      const a = (j * NU + ((i + 1) % NU)) * 3
      const b = (j * NU + ((i + NU - 1) % NU)) * 3
      const tx = pos[a] - pos[b]
      const tz = pos[a + 2] - pos[b + 2]
      const l = Math.hypot(tx, tz) || 1
      fila[i] = Math.abs((pos[m] - pos[k]) * tz - (pos[m + 2] - pos[k + 2]) * tx) / l
      largo += l / 2
      lejos = Math.max(lejos, Math.hypot(pos[k], pos[k + 2]))
    }
    fila.sort()
    vuelo[j] = fila[Math.floor(NU * 0.94)] / dy // un pico suelto no decide por todo el anillo
    vuelta[j] = largo
    radio[j] = lejos
  }
  const limite = (T.linea * T.encima) / T.capas[T.capas.length - 2] // con la penúltima capa: la última es la reserva
  const dificil = new Uint8Array(NV)
  // Un tramo acostado de menos de 3 mm la boquilla lo brinca sola.
  for (let j = 0; j < NV; ) {
    if (vuelo[j] <= limite) {
      j++
      continue
    }
    let k = j
    while (k < NV && vuelo[k] > limite) k++
    if (Math.abs(c.r[k] - c.r[j]) > 3 || k - j > 6) for (let q = j; q < k; q++) dificil[q] = 1
    j = k
  }
  return { c, pos, vuelo, vuelta, radio, dificil, limite }
}

/** Qué tan mal sale el tramo [a, b] parado (o = 1) o de cabeza (o = −1). */
function costo(A, a, b, o) {
  const { c, dificil } = A
  let piso = Infinity
  for (let j = a; j <= b; j++) piso = Math.min(piso, o * c.y[j])
  let afuera = 0
  let adentro = 0
  let islas = 0
  for (let j = a; j < b; j++) {
    if (!dificil[j]) continue
    const z = (o * (c.y[j] + c.y[j + 1])) / 2 - piso
    if (z < 0.8) continue // va acostado en la cama
    const ds = Math.hypot(c.r[j + 1] - c.r[j], c.y[j + 1] - c.y[j])
    if (o * (c.ny[j] + c.ny[j + 1]) < 0) afuera += ds
    else adentro += ds
  }
  // Lo que empezaría en el aire
  let sube = 0
  let ultimo = o * c.y[a]
  let valle = o * c.y[a]
  for (let j = a + 1; j <= b + 1; j++) {
    const z = j <= b ? o * c.y[j] : Infinity
    if (z < ultimo - 0.02) {
      if (sube > 0) sube = 0
      valle = z
    } else if (z > ultimo + 0.02) {
      if (sube === 0 && valle - piso > 1.5) {
        const queda = j <= b ? Math.max(...rango(c.y, j, Math.min(b, j + 12)).map((y) => o * y)) - valle : 2
        if (queda > 1 || j > b) islas++
      }
      sube = 1
      valle = z
    }
    ultimo = z
  }
  return { total: afuera + adentro * 0.12 + islas * 26, afuera, adentro, islas, o }
}
const rango = (y, a, b) => Array.from({ length: b - a + 1 }, (_, i) => y[a + i])
const mejorPostura = (A, a, b) => {
  const p = costo(A, a, b, 1)
  const q = costo(A, a, b, -1)
  return p.total <= q.total + 3 ? p : q
}

/** Parte la silueta donde más mejora y menos se ve. */
function parte(A, T) {
  const { c, vuelo } = A
  const rMax = Math.max(...c.r)
  let piezas = [{ a: 0, b: NV, m: mejorPostura(A, 0, NV) }]
  while (piezas.length < T.piezasMax) {
    let mejor = null
    piezas.forEach((p, k) => {
      if (p.m.total < 9 || p.b - p.a < 14) return
      for (let j = p.a + 5; j <= p.b - 5; j += 2) {
        const i = mejorPostura(A, p.a, j)
        const s = mejorPostura(A, j, p.b)
        const v = Math.min(6, (vuelo[Math.max(0, j - 1)] + vuelo[Math.min(NV - 1, j)]) * 0.9)
        const gana = p.m.total - i.total - s.total - 11 - v - 5 * (c.r[j] / rMax)
        if (gana > 0 && (!mejor || gana > mejor.gana)) mejor = { gana, k, j, i, s }
      }
    })
    if (!mejor) break
    const p = piezas[mejor.k]
    piezas.splice(mejor.k, 1, { a: p.a, b: mejor.j, m: mejor.i }, { a: mejor.j, b: p.b, m: mejor.s })
  }
  return piezas
}

/** Busca el foco más grande que quepa y la altura donde va. Caber no alcanza: también hay que poder meterlo, por arriba, por abajo o por donde se une. */
function acomodaFoco(A, d, T, focos, uniones = []) {
  const { c, pos } = A
  const alto = c.y1 - c.y0
  const N = Math.ceil(alto) + 1
  const hueco = new Float64Array(N).fill(Infinity)
  for (let j = 0; j <= NV; j++) {
    let cerca = Infinity
    for (let i = 0; i < NU; i++) {
      const k = (j * NU + i) * 3
      cerca = Math.min(cerca, Math.hypot(pos[k], pos[k + 2]))
    }
    cerca -= T.pared
    const y = c.y[j] - c.y0
    const otra = j ? c.y[j - 1] - c.y0 : y
    for (let q = Math.max(0, Math.floor(Math.min(y, otra))); q <= Math.min(N - 1, Math.ceil(Math.max(y, otra))); q++) hueco[q] = Math.min(hueco[q], cerca)
  }
  const inicio = Math.round(c.y[0] - c.y0)
  let mejorTira = { r: 0, y: 0 }
  // de ese lugar a alguna abertura, ¿hay por dónde pasarlo?
  const entra = (f, y, mide) => {
    const pasa = f.radio + 1
    const libre = (a, b) => {
      for (let q = Math.max(0, Math.min(a, b)); q <= Math.min(N - 1, Math.max(a, b)); q++) if (hueco[q] < pasa) return false
      return true
    }
    return libre(inicio, y) || libre(y + mide, N - 1) || uniones.some((u) => libre(Math.round(u), u < y ? y : Math.round(Math.min(u, y + mide))))
  }
  for (const f of focos) {
    const mide = Math.min(f.alto, alto - 12)
    const techo = Math.max(inicio, alto - mide - 6)
    for (let y = inicio; y <= Math.min(techo, inicio + alto * 0.62); y += 3) {
      let min = Infinity
      for (let q = y + 4; q <= Math.min(N - 1, y + mide); q++) min = Math.min(min, hueco[q])
      if (min >= f.radio + f.holgura && entra(f, y, mide)) return { ...f, sube: y, centro: y + mide * 0.6, largo: mide, escala: 1 }
      if (f === focos[focos.length - 1] && min > mejorTira.r) mejorTira = { r: min, y }
    }
  }
  const f = focos[focos.length - 1]
  const mide = Math.min(f.alto, alto - 12)
  return { ...f, sube: mejorTira.y, centro: mejorTira.y + mide * 0.6, largo: mide, escala: (f.radio + f.holgura) / Math.max(3, mejorTira.r) }
}

/** Cuánto alarga el camino cada textura: entre más hondos y más juntos los dientes, más. Se midió con los archivos que escribe gcode.js,
    que gastan y tardan lo mismo que los del laminador de Elegoo. `m` es qué tan empinada va la onda en ese radio. */
const ALARGA = { lisa: 0, costilla: 0.42, gajo: 0.42, olas: 0.4, tejida: 0.2, rombo: 0.11, panal: 0.05 }
/** Estas se repiten en cuadros, no en dientes: lo que alargan depende solo de qué tanto salen. */
const ALARGA_CUADROS = { escama: 0.03, bolita: 0.009, espiga: 0.024 }
const camino = (d, r) => d.textura in ALARGA_CUADROS ? 1 + ALARGA_CUADROS[d.textura] * d.relieve : Math.sqrt(1 + (ALARGA[d.textura] ?? 0.4) * ((d.relieve * d.densidad) / 2 / Math.max(12, r)) ** 2)

/** Lo que pesa y tarda la base: su techo (seis capas macizas y lo demás al 15 %) y su pared de cinco líneas. Las patas son macizas y tan
    delgadas que cada capa tiene que esperar a enfriarse. */
function midaBase(tipo, R, H, hoyo) {
  const gramos = (mm3) => (mm3 / 1000) * 1.19
  const plato = (r, alto, macizo) => gramos(Math.PI * Math.max(0, r * r - hoyo * hoyo) * alto * macizo)
  if (tipo === 'disco') return { gramos: plato(R, 5, 0.367), segundos: plato(R, 5, 0.367) * 103 }
  if (tipo === 'patas') return { gramos: plato(R * 0.91, 5, 0.367) + 17, segundos: plato(R * 0.91, 5, 0.367) * 103 + 4200 }
  const [r, techo] = tipo === 'cono' ? [R * 0.605, R * 0.56] : [R * 0.95, R * 0.95]
  const g = (plato(techo, 3, 0.57) + gramos(TAU * (r - 1.2) * 2.4 * (H - 3))) * (tipo === 'bloque' ? 1.055 : 1)
  return { gramos: g, segundos: Math.max(g * 91, (H / 0.2) * 12) }
}

/** El piso de la pantalla, seis capas: de ahí se agarra de la base.
    Si la pieza de abajo se imprime de cabeza, el piso quedaría en el aire: va aparte y se pega. */
function pisoDe(d, A, volteada) {
  if (cuelloDe(d) > 0) return null
  const hoyo = hoyoDe(d)
  let area = -Math.PI * hoyo * hoyo
  for (let i = 0; i < NU; i++) {
    const [a, b] = [i * 3, ((i + 1) % NU) * 3]
    area += Math.abs(A.pos[a] * A.pos[b + 2] - A.pos[b] * A.pos[a + 2]) / 2
  }
  const alto = 1.2
  const gramos = Math.max(0, (area * alto) / 1000) * 1.19
  return { hoyo, alto, aparte: volteada, gramos, segundos: gramos * 96 }
}

/** Cómo se imprime y se arma. Se guarda por diseño: pedirlo dos veces no cuesta nada. */
export function planea(d, T = TOPES, focos = FOCOS) {
  const guardado = planes.get(d)
  if (guardado && guardado.T === T && guardado.focos === focos) return guardado.plan
  const A = analiza(d, T)
  const { c, vuelo, vuelta, radio, dificil } = A
  const partes = parte(A, T)
  const cambios = cambiosDeColor(d)
  const rayas = franjas(d)
  const alto = c.y1 - c.y0
  const una = partes.length === 1
  // de varios colores también: el archivo lo escribimos nosotros (gcode.js), y cambiar de rollo a media vuelta no estorba
  const florero = una && partes[0].m.o === 1 && partes[0].m.adentro <= 8 && partes[0].m.afuera <= 4 && !partes[0].m.islas && c.r[NV] > 7 && cuelloDe(d) === 0
  const pared = florero ? 0.8 : T.pared
  // en florero la línea mide siempre lo mismo de ancho: lo que gasta es el camino, no qué tan acostada va la pared
  const linea = florero ? pared : T.linea
  const rapidez = florero ? T.velocidadFlorero || 55 : T.velocidad || 75
  const pasadas = florero ? 1 : Math.round(T.pared / T.linea)
  // de la línea que se pide a la que sale: es redonda de las orillas y la impresora tira un poco menos
  const lleno = florero ? 0.885 : 0.95
  const avisos = []

  const toca = texturaEn(d, NV)
  const piezas = partes.map(({ a, b, m }) => {
    let y0 = Infinity
    let y1 = -Infinity
    let ancho = 0
    for (let j = a; j <= b; j++) {
      y0 = Math.min(y0, c.y[j])
      y1 = Math.max(y1, c.y[j])
      ancho = Math.max(ancho, radio[Math.min(j, NV - 1)])
    }
    const mm = Math.max(1, Math.ceil(y1 - y0))
    const capa = new Float64Array(mm).fill(T.capas[1])
    const recorrido = new Float64Array(mm)
    let volumen = 0
    let peor = 0
    for (let j = a; j < b; j++) {
      const za = m.o === 1 ? Math.min(c.y[j], c.y[j + 1]) - y0 : y1 - Math.max(c.y[j], c.y[j + 1])
      const zb = m.o === 1 ? Math.max(c.y[j], c.y[j + 1]) - y0 : y1 - Math.min(c.y[j], c.y[j + 1])
      const ds = Math.hypot(c.r[j + 1] - c.r[j], c.y[j + 1] - c.y[j])
      const par = florero ? 1 : loParada(c.nr[j])
      const area = vuelta[j] * (par * (zb - za) + (1 - par) * ds)
      const textura = 1 + (camino(d, c.r[j]) - 1) * toca[j] ** 2
      volumen += area * pared * textura * lleno
      if (!dificil[j]) peor = Math.max(peor, vuelo[j])
      const pide = dificil[j] ? 0.12 : (T.linea * T.encima) / Math.max(0.01, vuelo[j])
      const h = T.capas.find((q) => q <= pide + 1e-9) || T.capas[T.capas.length - 1]
      const i0 = tope(Math.floor(za), 0, mm - 1)
      const i1 = tope(Math.ceil(zb) - 1, i0, mm - 1)
      for (let q = i0; q <= i1; q++) {
        capa[q] = Math.min(capa[q], h)
        recorrido[q] += (area * textura * pasadas) / (i1 - i0 + 1) // largo de línea por mm de altura, a capa de 1 mm
      }
    }
    // La boquilla no brinca de gruesa a fina de golpe
    for (let q = 1; q < mm; q++) capa[q] = Math.min(capa[q], capa[q - 1] + 0.03)
    for (let q = mm - 2; q >= 0; q--) capa[q] = Math.min(capa[q], capa[q + 1] + 0.03)
    let capas = 0
    let segundos = 0
    for (let q = 0; q < mm; q++) {
      const h = capa[q]
      const n = 1 / h
      const v = Math.min(rapidez, (T.caudal || 9) / (linea * h))
      capas += n
      segundos += Math.max((recorrido[q] * n * 1.17) / v, n * (T.segundosPorCapa || 12)) // el PETG pide doce segundos por capa para enfriarse
    }
    const soporte = m.adentro > 8 || m.afuera > 4 || m.islas > 0
    if (soporte) volumen *= 1.18
    // cambios de color que caen dentro de esta pieza
    const entran = rayas.slice(1).map((f) => f.desde * alto - (y0 - c.y0)).filter((y) => y > 0.5 && y < y1 - y0 - 0.5)
    const dentro = entran.length
    // al lado sube una torrecita donde se limpia la boquilla, hasta el último cambio: 0.11 g y 11 s por milímetro
    const torre = dentro && !florero ? (m.o === 1 ? Math.max(...entran) : y1 - y0 - Math.min(...entran)) : 0
    segundos += dentro * (T.cambioColor || 95) + torre * 11
    const colores = [...new Set(rayas.filter((f) => f.hasta * alto > y0 - c.y0 + 0.5 && f.desde * alto < y1 - c.y0 - 0.5).map((f) => f.color))]
    return {
      desde: a / NV,
      hasta: b / NV,
      volteada: m.o === -1,
      soporte,
      alto: y1 - y0,
      ancho: 2 * (ancho + d.relieve),
      capaFina: Math.min(...capa),
      capa,
      capas: Math.round(capas),
      grados: (Math.atan(peor) * 180) / Math.PI,
      gramos: (volumen / 1000) * (T.densidad || 1.25) + dentro * (T.purga || 0.5) + torre * 0.11,
      segundos: segundos * (soporte ? 1.2 : 1),
      colores,
    }
  })

  const suelo = pisoDe(d, A, piezas[0].volteada)
  if (suelo && !suelo.aparte) {
    piezas[0].gramos += suelo.gramos
    piezas[0].segundos += suelo.segundos
  }
  const foco = acomodaFoco(A, d, T, focos, piezas.slice(1).map((p) => silY(c, p.desde)))
  const base = radioBase(d)
  // Que no se caiga: el ángulo al que se iría de lado, con el peso de la pantalla arriba.
  const altoBase = ALTO_BASE[d.base]
  let mPantalla = 0
  let mAltura = 0
  for (let j = 0; j < NV; j++) {
    const ds = Math.hypot(c.r[j + 1] - c.r[j], c.y[j + 1] - c.y[j])
    mPantalla += vuelta[j] * ds
    mAltura += vuelta[j] * ds * ((c.y[j] + c.y[j + 1]) / 2 - c.y0)
  }
  const gPantalla = piezas.reduce((s, p) => s + p.gramos, 0) + 70 // con foco y socket
  const hPantalla = altoBase + mAltura / (mPantalla || 1)
  const mBase = midaBase(d.base, base, altoBase, hoyoDe(d))
  const gBase = mBase.gramos
  const apoyo = d.base === 'cono' ? base * 0.65 : base * 0.95
  const quiere = Math.tan((13 * Math.PI) / 180)
  const h = apoyo / quiere // el centro de peso puede estar hasta esta altura
  const falta = (gPantalla * (hPantalla - h) + gBase * (altoBase * 0.45 - h)) / Math.max(5, h - 12)
  const contrapeso = falta > 10 ? Math.min(900, Math.ceil(falta / 50) * 50) : 0

  const uniones = piezas.slice(1).map((p) => ({ en: p.desde, y: silY(c, p.desde), radio: silR(c, p.desde) }))
  if (c.r[NV] < 12) avisos.push('Va cerrada de arriba: usa un foco de 5 W o menos.')
  if (contrapeso) avisos.push(`La base lleva ${contrapeso} g de contrapeso para que no se ladee.`)
  if (foco.sube - cuelloDe(d) > 12) avisos.push(`El foco va ${Math.round(foco.sube / 10)} cm arriba de la base, en un poste.`)
  if (foco.escala > 1.01) avisos.push('Queda muy angosta para un foco, se imprime un poco más grande.')
  if (piezas.some((p) => p.soporte)) avisos.push('Lleva soporte por dentro, se quita con la mano antes de armarla.')

  const plan = {
    piezas,
    uniones,
    modo: florero ? 'florero' : 'cascara',
    pared,
    piso: suelo,
    foco,
    cuello: cuelloDe(d),
    base: { tipo: d.base, radio: base, alto: altoBase, contrapeso, gramos: gBase, segundos: mBase.segundos },
    cambios,
    capas: piezas.reduce((s, p) => s + p.capas, 0),
    gramos: piezas.reduce((s, p) => s + p.gramos, 0) + uniones.length * 6 + (suelo?.aparte ? suelo.gramos : 0),
    segundos: piezas.reduce((s, p) => s + p.segundos, 0) + uniones.length * 420 + (suelo?.aparte ? suelo.segundos : 0),
    grados: Math.max(...piezas.map((p) => p.grados)),
    avisos,
  }
  plan.horas = plan.segundos / 3600
  planes.set(d, { T, focos, plan })
  return plan
}
const silR = (c, s) => c.r[Math.round(s * NV)]
const silY = (c, s) => c.y[Math.round(s * NV)] - c.y0

/** El diseño que de verdad se manda a hacer. Se le mueve lo menos posible, y solo para que le quepa un foco de los que se consiguen. */
export function resuelve(x, T = TOPES, focos = FOCOS) {
  let d = sanea(x, T)
  // Si nomás le cabe la tira, se engorda unos milímetros donde está más flaca: con eso ya entra el tubular, que venden en cualquier ferretería
  const flaco = focos.find((f) => f.id === 'tubo')
  if (flaco && planea(d, T, focos).foco.id === 'tira') {
    const r0 = (flaco.radio + flaco.holgura + T.pared + 0.6) / alcance(d).min
    const gorda = sanea({ ...d, linea: d.linea.map(([r, y, e]) => [elMayor(r, r0), y, e]) }, T)
    if (planea(gorda, T, focos).foco.id !== 'tira') d = gorda
  }
  for (let v = 0; v < 3; v++) {
    const { foco } = planea(d, T, focos)
    if (foco.escala <= 1.01) break
    const lejos = Math.max(...d.linea.map((p) => p[0])) * alcance(d).max + d.relieve
    const alto = Math.max(...d.linea.map((p) => p[1]))
    const k = Math.min(foco.escala, T.radioMax / lejos, T.altoMax / alto)
    // si ya no crece parejo, se separa del eje: la silueta es la misma, un poco más ancha
    d = k > 1.01 ? sanea({ ...d, linea: d.linea.map(([r, y, e]) => [r * k, y * k, e]) }, T) : sanea({ ...d, linea: d.linea.map(([r, y, e]) => [r + 13 - 13 / foco.escala, y, e]) }, T)
  }
  return d
}

/** El precio, igual en la página y en el servidor. Uno por tamaño: jugar no es cotizar. */
export function precio(d, tarifas = TARIFAS) {
  const alto = Math.max(...d.linea.map((p) => p[1]))
  const t = tarifas.tamanos.find((x) => alto <= x.hasta) || tarifas.tamanos[tarifas.tamanos.length - 1]
  const extra = (new Set(d.colores).size - 1) * (tarifas.colorExtra || 0) + (d.grabado ? tarifas.grabado || 0 : 0)
  return { centavos: t.centavos + extra, tamano: t.id, nombre: t.nombre, extra }
}

/** Lo que le cuesta al estudio hacerla, renglón por renglón. Centavos. */
export function cuesta(plan, C = COSTOS) {
  const gramos = plan.gramos + plan.base.gramos
  const horas = (plan.segundos + plan.base.segundos) / 3600
  const r = {
    filamento: Math.round((gramos / 1000) * C.kiloFilamento),
    maquina: Math.round(horas * C.horaMaquina),
    piezas: C.foco + C.electrico,
    empaque: C.empaque,
    mano: Math.round(C.manoDeObra * (1 + 0.15 * (plan.piezas.length - 1))),
  }
  r.fallas = Math.round((r.filamento + r.maquina) * C.merma)
  r.total = r.filamento + r.maquina + r.piezas + r.empaque + r.mano + r.fallas
  return r
}
