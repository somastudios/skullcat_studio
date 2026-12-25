/* El cuaderno: ocho hojas de papel, y en cada una la lámpara es su sol.

   Cada hoja es una sola foto, rendida en Blender con tres luces sin color. Aquí se les pone color y se les sube o baja, y como la luz se suma,
   prender o apagar una lámpara sale igual que si se hubiera rendido otra vez.

   De una hoja a otra se va por el cable: la luz sale de la lámpara, pasa por el hocico del gato, se va por enfrente y entra por ese mismo lugar
   a la hoja que sigue. Mientras jalas con el dedo la luz se va bajando; pasando de cierto punto ya se va sola. Nada de esto es video: son fotos
   quietas y una cuenta, así que corre igual en cualquier teléfono. */
import { GATOS } from './gatos.js'
import { CABLES } from './cables.js'
import { CAMARA, enFoto } from './camara.js'
import { FOTOS } from './tanda.js'
import { DIA, RAMPAS, SOMBRA, papelDe, plastico, renglon } from './tinte.js'
import { COLA, FILAS, LUNA, vidrio } from './vidrio.js'

export const HOJAS = ['portada', 'faro', 'globos', 'fondo', 'volcan', 'azotea', 'blanca', 'caja']
/** Lo que mide la hoja adentro de la foto: su orilla de arriba y la de abajo. */
/** Cuánto de la foto mide de alto una lámpara de 28 cm. */
const talla = (lado) => enFoto(lado, 0, 0)[1] - enFoto(lado, 0, 2.8 * CAMARA[lado].escala)[1]
const orillas = (lado) => [enFoto(lado, 0, 5.2, -3.1)[1], enFoto(lado, 0, 0, 2.1)[1]]
export const HOJA = { alta: orillas('alta'), ancha: orillas('ancha') }
/** Las hojas que tienen día: al apagar su lámpara entra el sol. */
const CON_DIA = [null, 'faro', 'globos', 'fondo', 'volcan', 'azotea', 'pueblo', null]

// Qué tan transparente es el plástico de la lámpara de cada hoja, comparado contra su foto: 0 es parejo, como la naranja
const HONDO = [0, 0.6, 0.95, 0.35, 0.3, 0.12, 0, 0]

// Cuándo pasa cada cosa al ir de una hoja a otra, en segundos
const SALE = 0.34 // en esto la luz recorre el cable de aquí
const CRUZA = [0.24, 0.44] // a oscuras, una hoja se vuelve la otra
const ENTRA = [0.4, 0.84] // y el de allá, hasta su lámpara
const ACABA = 1.35

const tope = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const suave = (x) => x * x * (3 - 2 * x)
const tramo = (x, a, b) => tope((x - a) / (b - a))
/** Un foco que se prende: golpe, casi se va, y se queda. */
const enciende = (t) => (t < 0 ? 0 : t < 0.05 ? t * 11 : t < 0.11 ? 0.1 : t < 0.5 ? 0.5 + 0.56 * suave((t - 0.11) / 0.39) : 1 + 0.06 * Math.max(0, 1 - (t - 0.5) * 4))
/** Y el primero de todos: antes de prender se queda un ratito en pura chispa. */
const nace = (t) => (t < 0.16 ? 0 : t < 0.72 ? 0.0032 * suave(tramo(t, 0.16, 0.5)) * (1 + 0.35 * Math.sin(t * 47)) : enciende((t - 0.72) * 0.8))
/** Por dónde pasa la sombra del gato en cada foto: de qué orilla a qué orilla de la hoja, dónde pisa, cuánto mide y dónde la ve el gato de papel. */
const PASEA = { alta: { de: 0.1, a: 0.9, piso: 0.668, w: 0.74, h: 0.3966, mira: 0.34 }, ancha: { de: 0.07, a: 0.93, piso: 0.735, w: 0.4, h: 0.56, mira: 0.42 } }

/** Luego el letrero, letra por letra: SKULLCAT de corrido, un respiro, y STUDIO. */
const LETRA = (i) => 1.3 + i * 0.075 + (i > 7 ? 0.14 : 0)
const NACIO = LETRA(13) + 0.5
const tubo = (t) => (t <= 0 ? 0 : t < 0.045 ? 0.85 : t < 0.095 ? 0.12 : 0.6 + 0.4 * suave(tope((t - 0.095) / 0.22)))
const [NW, NH] = [64, 96] // de qué tamaño es la foto que dice cuánto lleva cada letra

export function abreCuaderno(canvas, { ruta = FOTOS, color = () => 'naranja', quieto = false, manual = false, alPintar = () => {}, alMedir = () => {}, alRendirse = () => {}, encajaEn = globalThis.encaja } = {}) {
  let v
  try {
    v = vidrio(canvas, { manual })
  } catch (e) {
    console.warn('El cuaderno se queda en fotos:', e.message)
  }
  if (!v) return null

  let poca = (navigator.deviceMemory || 8) <= 3
  let lado
  let W = 0
  let H = 0
  let dpr = 1
  let sitio = { x: 0, y: 0, w: 1, h: 1 }
  let base = sitio // donde cae la foto
  const lupa = { p: 0, meta: 0, a: null } // acercarse a la lámpara: { x, y, alto }
  let hora = 0
  let marco = 0
  let antes = 0
  let oculta = false
  let pide = () => {}

  let aqui = 0 // la hoja que se está viendo
  let quiere = 0 // a la que hay que llegar
  let cambio = null // { de, a, t, era }: la luz va por el cable
  let dedo = 0 // qué tanto la estás jalando, de 0 a 1
  let jalon = 0 // lo mismo, ya con tantito peso
  let reposo = 0 // cuánto lleva quieta
  let sinSombra = false
  let salio = false // ya fue a otra hoja: ya sabe cómo
  let mimo = 0 // cuánto falta para que se le pase el gusto
  let vaiven = 0
  // El gato se mueve a doce por segundo, como la sombra de la apertura. Está, menea la cola, y de rato en rato jala el cable
  const gato = { k: 0, t: 0, jala: 0, falta: 5 }
  // Y la sombra que cruza los cuartos en la apertura sigue por aquí: de rato en rato pasa por la pared, detrás de la lámpara
  const sombraGato = { x: null, k: 0, t: 0, f: 0, falta: 3.4 }

  // ── Colores: de cada hoja, el de su lámpara y el que le deja al papel. Y de paso los que se están yendo ──
  const pixeles = new Uint8Array(256 * 4 * FILAS)
  const filas = HOJAS.map((_, i) => ({ id: null, ahora: i, era: null, plastico: '#d8cfc0' }))
  let rampas
  let libre = 0
  const pon = (y, r) => {
    renglon(r, pixeles, y * 1024)
    if (rampas) v.fila(rampas, y, pixeles.subarray(y * 1024, y * 1024 + 1024))
  }
  const ponColor = (i, c) => {
    const r = typeof c === 'string' ? RAMPAS[c] || RAMPAS.naranja : c
    pon(i * 2, r)
    pon(i * 2 + 1, papelDe(r))
  }
  pon(LUNA, RAMPAS.luna)
  pon(LUNA + 1, DIA)
  pon(LUNA + 2, SOMBRA)
  const fila = (i) => {
    const { ahora: a, era: e } = filas[i]
    return [a * 2, (e ?? a) * 2, a * 2 + 1, (e ?? a) * 2 + 1]
  }

  // ── Las fotos: son pocas y chicas, así que una vez que llegan ahí se quedan ──
  const fotos = new Map() // nombre → { t, llega }
  const fallo = new Map()
  const falla = (n) => fallo.set(n, { veces: (fallo.get(n)?.veces || 0) + 1, hora: performance.now() })
  // lo que no llegó se vuelve a pedir, cada vez con más calma: a los 2 segundos, a los 4, a los 8…
  const yaToca = (n) => !fallo.has(n) || performance.now() - fallo.get(n).hora > 1000 * 2 ** Math.min(6, fallo.get(n).veces)
  /** Lo que no urge espera a un cuadro en que la hoja esté quieta. Si ya vas para allá, va de corrido. */
  async function turno(nombre) {
    do {
      if (cambio && HOJAS[cambio.a] === nombre) return
      await new Promise(requestAnimationFrame)
    } while (cambio)
  }
  function trae(nombre, priority = 'auto') {
    if (fotos.has(nombre) || !yaToca(nombre)) return fotos.get(nombre)
    const q = { t: null }
    const era = lado
    fotos.set(nombre, q)
    q.llega = (async () => {
      const r = await fetch(`${ruta}${era}/${nombre}.webp`, { priority })
      if (!r.ok) throw new Error(nombre + ' ' + r.status)
      const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
      if (fotos.get(nombre) !== q) return
      const t = priority === 'high' ? v.guarda(b, b.width, b.height) : await v.guardaDePoco(b, b.width, b.height, () => turno(nombre))
      b.close?.()
      if (fotos.get(nombre) !== q) return void v.suelta(t)
      q.t = t
      pide()
    })().catch(() => {
      falla(nombre)
      if (fotos.get(nombre) === q) fotos.delete(nombre)
    })
    return q
  }
  const tiene = (nombre) => fotos.get(nombre)?.t || null
  const suelta = () => {
    for (const q of fotos.values()) v.suelta(q.t)
    fotos.clear()
  }

  let pueblo = null // { p, meta }: el pueblo que se prende alrededor de tu lámpara
  let dia = null // { i, meta, cielo, imprime }: qué tan claro está
  let nacer = null // la primera vez que se prende la portada: cuántos segundos lleva. En −1 está todo negro, esperando
  let niveles = null
  const nivel = new Uint8Array(NW * NH)
  /** Cuánto lleva cada letra. Lo que no es letra recibe el promedio: es la luz que ellas le dan a lo demás. Regresa cuántas van. */
  function letrero(t) {
    const L = CABLES[lado].portada.letras || []
    const n = L.map((_, i) => tubo(t - LETRA(i)))
    nivel.fill(255 * (n.reduce((s, x) => s + x, 0) / n.length))
    L.forEach(([x0, y0, x1, y1], i) => {
      for (let y = Math.max(0, Math.floor(y0 * NH - 0.6)); y < Math.min(NH, y1 * NH + 0.6); y++) nivel.fill(255 * n[i], y * NW + Math.max(0, Math.round(x0 * NW - 0.3)), y * NW + Math.min(NW, Math.round(x1 * NW + 0.3)))
    })
    v.llena((niveles ||= v.chica(NW, NH)), NW, NH, nivel)
    return n.filter(Boolean).length
  }

  /** Lo que se va a necesitar: primero esta hoja, luego las de junto, y las demás cuando ya no estorban. */
  function surte() {
    if (oculta) return
    const i = cambio ? cambio.a : aqui
    trae(HOJAS[i], 'high')
    if (quiere !== i) trae(HOJAS[quiere], 'high')
    if (!tiene(HOJAS[i])) return
    if (nacer !== null) trae('portada.sin')
    if (nacer === -1 && fotos.has('faro')) return // mientras corre la apertura, el teléfono se dedica al video
    if (pueblo?.meta) trae('pueblo')
    if (dia?.meta) trae(CON_DIA[dia.i] + '.dia')
    const orden = HOJAS.map((_, k) => k).sort((a, b) => Math.abs(a - i - 0.1) - Math.abs(b - i - 0.1))
    // las posturas del gato son siete megas por hoja: las de las que quedaron lejos se sueltan, y si regresas vuelven del caché
    if (!cambio) for (const k of orden.slice(5)) {
      const n = HOJAS[k] + '.gato'
      if (tiene(n)) v.suelta(tiene(n)), fotos.delete(n)
    }
    if (orden.some((k) => fotos.has(HOJAS[k]) && !tiene(HOJAS[k]))) return // de a una: la que sigue no compite con las demás
    const falta = orden.find((k) => !tiene(HOJAS[k]) && yaToca(HOJAS[k]))
    if (falta !== undefined) return void trae(HOJAS[falta], Math.abs(falta - i) < 2 ? 'auto' : 'low')
    // lo que sigue es adorno: si la red está fallando, se espera a que se componga
    if ([...fallo.values()].some((f) => performance.now() - f.hora < 1600)) return
    if (!quieto && !poca) for (const k of orden.slice(0, 3)) if (GATOS[lado][HOJAS[k]] && !fotos.has(HOJAS[k] + '.gato') && yaToca(HOJAS[k] + '.gato')) return void trae(HOJAS[k] + '.gato', 'low')
    if (!quieto && !poca && !fotos.has('pasa') && yaToca('pasa')) return void trae('pasa', 'low')
    if (!quieto && !poca) for (const k of orden) if (!fotos.has(HOJAS[k] + '.fondo') && yaToca(HOJAS[k] + '.fondo')) return void trae(HOJAS[k] + '.fondo', 'low')
    if (CON_DIA[i] && !fotos.has(CON_DIA[i] + '.dia') && yaToca(CON_DIA[i] + '.dia')) trae(CON_DIA[i] + '.dia', 'low')
  }

  // ── Tamaño: el celular con su foto de pie, la compu con la suya acostada ──
  function mide() {
    const w = canvas.clientWidth || innerWidth
    const h = canvas.clientHeight || innerHeight
    const s = encajaEn(w, h)
    const d = Math.min(devicePixelRatio || 1, poca ? 1.5 : s.lado === 'alta' ? 2 : 1.6)
    if (s.lado !== lado) {
      lado = s.lado
      suelta()
      fallo.clear()
    }
    if (w !== W || h !== H || d !== dpr) {
      W = w
      H = h
      dpr = d
      canvas.width = Math.round(w * d)
      canvas.height = Math.round(h * d)
    }
    base = { x: s.x, y: s.y, w: s.w, h: s.h }
    encaja()
    alMedir({ lado, ...base, W, H })
    surte()
    pide()
  }
  /** Con la lupa, la lámpara queda en medio de `a` y del alto que se pida. */
  function encaja() {
    sitio = base
    if (!lupa.a || lupa.p < 1e-4) return
    const e = CAMARA[lado].escala
    const [lx, arriba] = enFoto(lado, 0, 2.8 * e)
    const L = { x: lx, y: (arriba + enFoto(lado, 0, 0)[1]) / 2, alto: talla(lado) } // dónde está y qué tan alta sale una lámpara de 28 cm
    const p = suave(lupa.p)
    const k = Math.exp(Math.log(lupa.a.alto / (base.h * L.alto)) * p)
    const [x0, y0] = [base.x + base.w * L.x, base.y + base.h * L.y]
    const [x1, y1] = [x0 + (lupa.a.x - x0) * p, y0 + (lupa.a.y - y0) * p]
    sitio = { x: x1 - base.w * k * L.x, y: y1 - base.h * k * L.y, w: base.w * k, h: base.h * k }
  }

  // ── Lo que se mueve ──
  const luces = HOJAS.map(() => ({ v: 1, meta: 1, t: 9 }))
  const mira = { x: 0, y: 0, mx: 0, my: 0 }
  let luna = 0.12
  let sombra = 0
  let onda = null
  const vivo = () => cambio || quiere !== aqui || mimo > 0 || Math.abs(dedo - jalon) > 1e-3 || lupa.p !== lupa.meta || luces.some((l) => l.v !== l.meta) || onda || nacer >= 0 && nacer !== null || (pueblo && pueblo.p !== pueblo.meta) || (dia && (dia.imprime || dia.cielo !== dia.meta)) || Math.abs(mira.mx - mira.x) + Math.abs(mira.my - mira.y) > 1e-4

  function pasea(dt) {
    const s = sombraGato
    const S = PASEA[lado]
    const puede = !cambio && nacer === null && luces[aqui].v > 0.9 && jalon < 0.02 && !(dia?.cielo > 0) && !(pueblo?.p > 0) && !oculta && !sinSombra && tiene('pasa') && tiene(HOJAS[aqui] + '.fondo')
    s.f = tope(s.f + (puede ? dt * 3 : -dt * 5), 0, 1)
    if (!s.f) s.x = null
    if (!puede) return void (s.falta = Math.max(s.falta, 0.6))
    if (s.x === null) {
      s.falta -= dt
      if (s.falta < 0) Object.assign(s, { x: S.de - S.w, k: 0, t: 0, falta: 16 + Math.random() * 14 })
      return
    }
    for (s.t += dt * 12; s.t >= 1; s.t--) {
      const era = s.x
      s.k++
      s.x += S.w * 0.0335 // lo que avanza cada paso: así las patas no patinan
      if (era + S.w < S.mira && s.x + S.w >= S.mira && !gato.jala) jalaCable() // el de papel la ve pasar
    }
    if (s.x > S.a) s.x = null
  }
  const jalaCable = () => Object.assign(gato, { k: GATOS[lado].portada?.quieto || 0, t: 0, jala: 1, falta: 5 + Math.random() * 5 })

  function avanza(dt) {
    hora += dt
    const s = 1 - Math.exp(-dt * 16)
    jalon += (dedo - jalon) * s
    if (Math.abs(dedo - jalon) < 1e-3) jalon = dedo
    reposo = cambio || jalon || nacer !== null ? 0 : reposo + dt
    salio ||= Boolean(cambio)
    mimo = Math.max(0, mimo - dt)
    vaiven += dt * (1.9 + 5.5 * Math.min(1, mimo))
    pasea(dt)
    gato.t += dt * (mimo > 0 ? 15 : 12)
    gato.falta -= dt
    for (; gato.t >= 1; gato.t--) {
      const G = GATOS[lado][HOJAS[cambio && cambio.t > CRUZA[0] ? cambio.a : aqui]] || { quieto: 20, n: 32 }
      gato.k++
      if (gato.jala ? gato.k >= G.n : gato.k >= G.quieto) {
        gato.k = !gato.jala && gato.falta < 0 ? ((gato.jala = 1), G.quieto) : ((gato.jala = 0), 0)
        if (gato.jala) gato.falta = 5 + Math.random() * 5
      }
    }
    if (!cambio && quiere !== aqui) {
      if (quieto) {
        if (tiene(HOJAS[quiere])) aqui = quiere
      } else cambio = { de: aqui, a: quiere, t: 0, era: luces[aqui].v * apagada(jalon) }
    }
    if (cambio) {
      const c = cambio
      const listo = tiene(HOJAS[c.a])
      if (c.t < CRUZA[0] && quiere !== c.a) c.a = quiere // cambiaste de idea y todavía no se ve cuál sigue
      const prisa = quiere !== c.a ? 1.8 : 1
      let t = c.t + dt * prisa
      if (!listo) t = Math.min(t, CRUZA[0]) // sin su foto, la luz espera a oscuras en la orilla
      if (c.t < ENTRA[0] && t >= ENTRA[0]) jalaCable() // da el tirón cuando le pasa la luz por el hocico
      if (c.t < ENTRA[1] && t >= ENTRA[1]) {
        aqui = c.a
        luces[aqui].v = 0
        luces[aqui].t = 0
      }
      c.t = t
      if (c.t >= ENTRA[1] && (quiere !== aqui || c.t >= ACABA)) cambio = null
    }
    luces.forEach((l, i) => {
      if (l.v === l.meta || (cambio && i === cambio.a && cambio.t < ENTRA[1])) return
      l.t += dt
      if (l.meta > 0) l.v = l.t > 0.8 ? 1 : enciende(l.t)
      else l.v = l.t > 0.34 ? 0 : (1 - l.t / 0.34) ** 2.4
    })
    if (nacer !== null && nacer >= 0) {
      nacer += dt
      if (nacer > NACIO || (cambio && cambio.t > CRUZA[1])) {
        nacer = null
        v.suelta(tiene('portada.sin')) // ya no se vuelve a usar
        fotos.delete('portada.sin')
      }
    }
    if (onda) {
      onda.r += dt * (0.7 + onda.r * 2.1)
      if (onda.r > 1.5) {
        filas[onda.i].era = null
        onda = null
      }
    }
    if (lupa.p !== lupa.meta) {
      lupa.p = quieto ? lupa.meta : lupa.p + tope(lupa.meta - lupa.p, -dt * 2.4, dt * 1.9)
      if (!lupa.p) lupa.a = null
      encaja()
    }
    if (dia) {
      const va = dia.meta && tiene(CON_DIA[dia.i] + '.dia') ? 1 : 0
      dia.cielo = quieto ? va : tope(dia.cielo + tope(va - dia.cielo, -dt * 2.4, dt * 0.9))
      if (dia.imprime) dia.imprime = dia.imprime < 0.26 ? 0 : dia.imprime - dt * 0.66
      if (!dia.meta && !dia.cielo) dia = null
    }
    // si vas llegando con tu lámpara ya hecha, el pueblo se pone a oscuras: cuando se prende ya estaba ahí
    if (cambio?.a === 6 && pueblo?.meta && tiene('pueblo') && cambio.t < CRUZA[0]) pueblo.p = 1
    if (pueblo) {
      if (!pueblo.meta || tiene('pueblo')) pueblo.p += tope(pueblo.meta - pueblo.p, -dt * 2.2, dt / 1.1)
      if (!pueblo.meta && !pueblo.p) pueblo = null
    }
    const m = 1 - Math.exp(-dt * 5)
    mira.x += (mira.mx - mira.x) * m
    mira.y += (mira.my - mira.y) * m
  }
  /** El dedo es como un regulador: conforme jalas, la luz baja. */
  const apagada = (d) => (1 - 0.93 * suave(d)) ** 1.6

  /** La luz que corre: unos puntos seguidos sobre el cable, el de adelante con más fuerza. */
  const cola = new Float32Array(COLA * 3)
  function corre(camino, p, fuerza, dedonde) {
    const P = camino.cable
    const n = P.length - 1
    for (let i = 0; i < COLA; i++) {
      const s = tope(p - (dedonde * i * 0.022), 0, 1) * n
      const k = Math.min(n - 1, Math.floor(s))
      cola[i * 3] = P[k][0] + (P[k + 1][0] - P[k][0]) * (s - k)
      cola[i * 3 + 1] = P[k][1] + (P[k + 1][1] - P[k][1]) * (s - k)
      cola[i * 3 + 2] = fuerza * (1 - i / COLA) ** 1.5
    }
  }

  function pinta() {
    const c = cambio
    const de = c ? c.de : aqui
    const a = c ? c.a : aqui
    const mezcla = c ? suave(tramo(c.t, ...CRUZA)) : 0
    const nombre = (i) => (i === 6 && pueblo?.p === 1 && tiene('pueblo') ? 'pueblo' : HOJAS[i])
    if (!tiene(nombre(de)) && !(c && tiene(nombre(a)))) return // todavía no hay nada que enseñar: se queda lo que estaba
    const camino = (i) => CABLES[lado][HOJAS[i]] || CABLES[lado].portada
    // el foco respira tantito
    const late = quieto ? 1 : 1 + 0.012 * Math.sin(hora * 7.3) * Math.sin(hora * 2.1) + 0.006 * Math.sin(hora * 23)
    const suGato = (i) => (!quieto && GATOS[lado][HOJAS[i]] && !(i === 6 && pueblo?.p > 0) ? tiene(HOJAS[i] + '.gato') : null)
    const pose = (i) => {
      const G = GATOS[lado][HOJAS[i]]
      const k = Math.min(gato.k, G ? G.n - 1 : 0)
      return suGato(i) ? [k % G.cols, Math.floor(k / G.cols), G.cols, G.filas] : [0, 0, 0, 0]
    }
    const caja = (i) => GATOS[lado][HOJAS[i]]?.caja || [0, 0, 1, 1]
    const rabo = (i) => (quieto || suGato(i) || !camino(i).cola ? [0, 0, 1, 0] : [...camino(i).cola, 0.055, 0.0085 * (1 + 0.5 * Math.min(1, mimo)) * Math.sin(vaiven + i) * (0.6 + 0.4 * Math.sin(hora * 0.7))])
    let va = luces[de].v
    let luz = luces[a].v
    if (c) {
      va = c.era * (1 - tramo(c.t, 0, 0.2)) ** 2
      luz = c.t < ENTRA[1] ? 0 : luces[a].v
    } else va *= apagada(jalon)
    let noche = luna * (1 + 2.6 * (1 - Math.min(1, c ? Math.max(va, luz) : va)))
    if (nacer !== null) {
      va *= c ? 1 : nace(nacer)
      noche = luna * suave(tramo(nacer, 0.7, 1.9))
    }
    const u = {
      uPantalla: [canvas.width, canvas.height], uEncaja: [sitio.x * dpr, sitio.y * dpr, sitio.w * dpr, sitio.h * dpr], uHora: hora % 97, uSombra: sombra, uFilo: 0.05,
      uFilas0: fila(de), uFilas1: fila(a), uPrende: [va * late, luz * late], uLuna: noche, uMezcla: mezcla, uOnda: [0, 0], uHondo: [HONDO[de], HONDO[a]], uTalla: talla(lado), uSol: [...camino(de).foco, ...camino(a).foco], uRabo0: rabo(de), uRabo1: rabo(a), uCaja0: caja(de), uCaja1: caja(a), uPose0: pose(de), uPose1: pose(a), uPasea: [0, 0, 1, 1], uPaso: [0, 0, 0, 0],
      uCola: cola, uPulso: 0, uAsoma: [0, 0], uDia: [0, 0, 0], uOro: [1, 1, 0], uLetrero: 0,
    }
    const tex = { uRampa: rampas, uFoto0: tiene(nombre(de)), uFoto1: c ? tiene(nombre(a)) : null, uGato0: suGato(de), uGato1: suGato(a) }
    let letras = 0
    if (nacer >= 0 && nacer !== null && !c && tiene('portada.sin')) {
      letras = letrero(nacer)
      Object.assign(tex, { uFoto0: tiene('portada.sin'), uFoto1: tiene('portada'), uNiveles: niveles })
      Object.assign(u, { uLetrero: 1, uFilas1: u.uFilas0, uPrende: [va * late, va * late], uRabo1: u.uRabo0, uCaja1: u.uCaja0, uPose1: u.uPose0 }), (tex.uGato1 = tex.uGato0)
    }
    if (!tex.uFoto0) u.uMezcla = 1
    if (c && !tex.uFoto1) u.uMezcla = 0
    if (onda) u.uOnda = [onda.i === de ? onda.r : 0, onda.i === a ? onda.r : 0]
    // el pueblo se prende alrededor de la hoja en blanco
    if (!c && aqui === 6 && pueblo && pueblo.p > 0 && pueblo.p < 1 && tiene('pueblo')) Object.assign(u, { uMezcla: suave(pueblo.p), uFilas1: fila(6), uPrende: [va * late, va * late], uRabo1: rabo(6) }), (tex.uFoto1 = tiene('pueblo'))
    // la luz por el cable
    if (c) {
      const sale = tramo(c.t, 0, SALE)
      const entra = tramo(c.t, ...ENTRA)
      if (c.t < CRUZA[0] || (sale < 1 && c.era > 0.02)) corre(camino(de), Math.max(0.02, suave(sale) * 0.5 + sale * 0.5) * 1.06, (sale < 1 ? 1 : 0.25 + 0.2 * Math.sin(hora * 9)) * Math.min(1, 0.3 + c.era), 1)
      else if (entra > 0 && entra < 1) corre(camino(a), 1 - entra, 1, -1)
      else cola.fill(0)
      if (cola[2]) u.uPulso = fila(c.t < CRUZA[0] ? de : a)[0] + 0.001
    } else if (jalon > 0.01) {
      corre(camino(aqui), 0.02 + 0.16 * jalon, jalon * luces[aqui].v, 1)
      u.uPulso = fila(aqui)[0] + 0.001
    } else if (!salio && !quieto && aqui === 0 && reposo > 2.6) {
      // en la portada, cada tanto se le va un poquito de luz por el cable: así se ve por dónde sigue
      const t = ((reposo - 2.6) % 5.4) / 1.1
      if (t < 1) {
        corre(camino(0), suave(t) * 1.06, 0.55 * Math.min(1, t * 7), 1)
        u.uPulso = fila(0)[0] + 0.001
      }
    }
    if (!quieto && !c && nacer === null) {
      const f = tiene(HOJAS[aqui] + '.fondo')
      if (f) {
        tex.uFondo0 = tex.uFondo1 = f // el pueblo se prende sobre esta misma hoja: las dos se asoman igual
        u.uAsoma = [mira.x * (1 - jalon), mira.y * (1 - jalon)]
      }
    }
    if (sombraGato.x !== null && tex.uFondo0) {
      const S = PASEA[lado]
      const k = sombraGato.k % 16
      tex.uPasa = tiene('pasa')
      u.uPasea = [sombraGato.x, S.piso - S.h, S.w, S.h]
      u.uPaso = [k % 4, k >> 2, 0.8 * suave(sombraGato.f), 0]
    }
    // De día. En cuanto te vas a otra hoja se vuelve a hacer de noche
    let claro = 0
    if (dia && dia.i === aqui && dia.cielo > 0 && tiene(CON_DIA[dia.i] + '.dia')) claro = suave(dia.cielo) * (c ? 1 - tramo(c.t, 0, 0.18) : 1 - jalon)
    if (claro > 0) {
      const bajo = suave(1 - dia.cielo)
      tex.uClaro = tiene(CON_DIA[dia.i] + '.dia')
      u.uDia = [claro, claro, claro]
      u.uOro = [1 - 0.24 * bajo, 1 - 0.5 * bajo, dia.imprime]
      u.uLuna *= 1 - claro
      u.uAsoma = [0, 0]
    }
    v.pinta(tex, u)
    const hoja = c && c.t > (CRUZA[0] + CRUZA[1]) / 2 ? a : de
    alPintar({ pos: api.pos, hoja, quieta: !c && jalon < 0.05 && nacer === null, puesta: c ? c.t > CRUZA[1] : jalon < 0.05, luz: c ? Math.max(va, luz) : va, dia: claro, sol: dia ? dia.cielo : 0, nace: nacer !== null && !c && nacer < NACIO - 0.42, letras })
  }

  // ── El compás ──
  let ultimo = 0
  let ocioso = 0
  function cuadro(t) {
    marco = 0
    const dt = Math.min(0.05, antes ? (t - antes) / 1000 : 0.016)
    antes = t
    if (oculta) return void (antes = 0)
    avanza(dt)
    pinta()
    if (t - ultimo > 120) {
      ultimo = t
      surte()
    }
    ocioso = vivo() ? 0 : ocioso + dt
    if (nacer === -1 && tiene(HOJAS[0])) antes = 0
    else if (vivo() || (!quieto && ocioso < 90)) pide()
    else antes = 0
  }
  pide = () => {
    if (!marco && !oculta && !manual) marco = requestAnimationFrame(cuadro)
  }

  rampas = v.rampas(pixeles)
  HOJAS.forEach((_, i) => {
    filas[i].id = color(i)
    ponColor(i, filas[i].id)
  })

  // Si el sistema le quita la tarjeta a la página, se arma otra vez, ahora con menos cosas. Pero no se pelea:
  // pedirla una y otra vez es lo que hace que la pantalla parpadee y que el teléfono acabe cerrando la aplicación
  let perdidas = 0
  canvas.addEventListener('webglcontextlost', (e) => {
    oculta = true
    poca = true
    if (++perdidas > 2) return void alRendirse()
    e.preventDefault()
  })
  canvas.addEventListener('webglcontextrestored', () => {
    v.arma()
    rampas = v.rampas(pixeles)
    fotos.clear()
    oculta = false
    mide()
  })

  const toca = () => {
    ocioso = 0
    pide()
  }
  const api = {
    /** En qué hoja vas. A media ida no es un número entero. */
    get pos() { return cambio ? cambio.de + (cambio.a - cambio.de) * tope(0.1 + cambio.t / 1.05, 0.1, 0.9) : quiere !== aqui ? aqui + Math.sign(quiere - aqui) * 0.1 : aqui },
    get lado() { return lado },
    get sitio() { return sitio },
    /** Lo mismo, sin la lupa. */
    get base() { return base },
    get lista() { return Boolean(tiene(HOJAS[aqui])) },
    /** La primera foto ya está en la tarjeta. */
    primera: () => trae(HOJAS[aqui], 'high')?.llega ?? Promise.resolve(),
    mide,
    /** A qué hoja ir. Con `ya`, sin recorrido. */
    va(h, { ya = false } = {}) {
      quiere = tope(Math.round(h), 0, HOJAS.length - 1)
      if (ya) {
        aqui = quiere
        cambio = null
        dedo = jalon = 0
        surte()
      }
      if (quiere !== aqui) dedo = 0
      toca()
    },
    /** Qué tanto la estás jalando, de 0 a 1: la luz baja y se empieza a ir por el cable. */
    levanta(f) {
      if (f === dedo) return
      dedo = quieto ? 0 : f
      toca()
    },
    /** El color de una hoja. Si la estás viendo, el nuevo sale del foco hacia afuera. `muestra`: de qué color es su plástico apagado. */
    color(i, id, { ya = false, muestra } = {}) {
      const f = filas[i]
      if (muestra && muestra !== f.plastico) {
        if (dia?.i === i) {
          pon(LUNA + 4, plastico(f.plastico))
          pon(LUNA + 3, plastico(muestra))
          dia.imprime = ya || quieto ? 0 : 0.78
        }
        f.plastico = muestra
        toca()
      }
      if (f.id === id) return
      if (!ya && !quieto && aqui === i && luces[i].meta && !cambio) {
        // el que se va se guarda en un lugar de paso mientras la onda lo tapa
        const paso_ = 12 + (libre = (libre + 1) % 3)
        ponColor(paso_, f.id)
        f.era = paso_
        onda = { i, r: 0.02 }
      }
      ponColor(i, id)
      f.id = id
      toca()
    },
    /** Prender o apagar la lámpara de una hoja. Apagada queda la luna. */
    prende(i, si = true, { ya = false } = {}) {
      const l = luces[i]
      if (l.meta === (si ? 1 : 0)) return
      l.meta = si ? 1 : 0
      l.t = quieto || ya ? 9 : 0
      if (quieto || ya) l.v = l.meta
      toca()
    },
    prendida: (i) => luces[i].meta > 0,
    /** Con la lámpara apagada, que entre el sol. En las hojas que no tienen día se queda la luna. */
    amanece(i, si = true, { ya = false } = {}) {
      if (!CON_DIA[i] || (i === 6 && si && !pueblo?.meta)) return
      if (!si) {
        if (dia) dia.meta = 0
        if (ya) dia = null
        return toca()
      }
      if (dia?.i !== i) {
        dia = { i, meta: 1, imprime: 0, cielo: 0 }
        pon(LUNA + 3, plastico(filas[i].plastico))
      }
      dia.meta = 1
      trae(CON_DIA[i] + '.dia', 'high')
      toca()
    },
    /** Acercarse a la lámpara, o regresar con null. */
    acerca(a) {
      if (a) lupa.a = a
      lupa.meta = a ? 1 : 0
      if (a && lupa.p === 1) encaja()
      toca()
    },
    /** Asomarse con el mouse o inclinando el celular: x, y de −1 a 1. */
    asoma(x, y) {
      mira.mx = tope(x, -1, 1) * 0.034
      mira.my = tope(y, -1, 1) * 0.016
      toca()
    },
    pueblo(si) {
      if (si && !pueblo) pueblo = { p: 0, meta: 1 }
      else if (pueblo) pueblo.meta = si ? 1 : 0
      if (si) trae('pueblo')
      toca()
    },
    preparaPueblo: () => trae('pueblo'),
    get puebloVa() { return pueblo ? pueblo.p : 0 },
    /** Se prende por primera vez: sale de lo negro, con una chispa. Es donde acaba la apertura. */
    async nace() {
      await api.primera()
      if (!quieto) await Promise.race([trae('portada.sin')?.llega, new Promise((r) => setTimeout(r, 900))]) // sin esa foto el letrero se prende de un jalón
      nacer = quieto ? null : 0
      antes = 0
      toca()
    },
    /** Todo negro, esperando la chispa. Mientras corre la apertura no se pinta nada: el teléfono se dedica al video. */
    apagaTodo() {
      nacer = -1
      toca()
    },
    get naciendo() { return nacer !== null },
    sombra(k) {
      sombra = k
      toca()
    },
    set oculta(si) {
      if (oculta === si) return
      oculta = si
      if (!si) toca()
    },
    get oculta() { return oculta },
    despierta: toca,
    /** Para las pruebas: avanza y pinta en este momento. */
    ya(dt = 0) {
      if (dt) for (let q = 0; q < Math.ceil(dt / 0.016); q++) avanza(Math.min(0.016, dt))
      surte()
      pinta()
    },
    /** Dónde está el gato de esta hoja en la pantalla. */
    get gato() {
      const c = CABLES[lado][HOJAS[aqui]]
      if (!c) return null
      const [x, y] = c.cable[Math.round(c.boca * (c.cable.length - 1))] // su hocico
      const x0 = Math.min(x - 0.15, c.cola ? c.cola[0] : 1)
      const y1 = Math.max(y + 0.1, c.cola ? c.cola[1] : 0)
      return { x: base.x + x0 * base.w, y: base.y + (y - 0.075) * base.h, w: (x + 0.03 - x0) * base.w, h: (y1 - y + 0.075) * base.h }
    },
    /** Lo acariciaron: mueve la cola con más ganas un rato. */
    /** Que la sombra pase en tantos segundos. */
    llamaSombra(seg) {
      if (sombraGato.x === null) sombraGato.falta = seg
    },
    /** Mientras alguien dibuja, la sombra no pasa. */
    set sinSombra(si) { sinSombra = si },
    /** Para mirarlo quieto en una postura. */
    posa(k, x) {
      Object.assign(gato, { k, t: -1e9 })
      if (x !== undefined) Object.assign(sombraGato, { x, k, t: -1e9, f: 1 })
      pide()
    },
    mima(seg = 2) {
      mimo = seg
      api.llamaSombra(1.1)
      jalaCable()
      toca()
    },
    /** Para saber cómo va. */
    get cuentas() {
      return { lado, dpr, nacer, pos: api.pos, fotos: [...fotos].filter(([, q]) => q.t).map(([n]) => n), cambio: cambio && { ...cambio }, dia: dia && { ...dia } }
    },
  }
  mide()
  return api
}
