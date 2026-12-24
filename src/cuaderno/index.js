/* El cuaderno: ocho hojas de papel que se arman con el dedo, y en cada una la lámpara es su sol.

   Se rindió una sola vez en Blender con tres luces sin color: la lámpara que se va, la que llega y la luna. Aquí se escoge qué cuadro va y
   se le pone color. `pos` es en qué hoja vas: 2 es la hoja 2 quieta, 2.5 es la hoja 2 a medio voltear. */
import { baja, conChip, corre, formato } from './cinta.js'
import { DIA, RAMPAS, SOMBRA, plastico, renglon } from './tinte.js'
import { FILAS, vidrio } from './vidrio.js'

export const HOJAS = ['portada', 'faro', 'globos', 'fondo', 'volcan', 'azotea', 'blanca', 'caja']
/** Dónde está el foco en cada hoja, de 0 a 1 en la foto: de ahí sale la luz nueva al cambiar de color. */
const SOL = { alta: [0.5, 0.485], ancha: [0.5, 0.52] }
/** Lo que mide la hoja adentro de la foto: su orilla de arriba y la de abajo. */
export const HOJA = { alta: [0.105, 0.791], ancha: [0.075, 0.916] }
/** Las hojas que tienen día: al apagar su lámpara entra el sol. */
const CON_DIA = [null, 'faro', 'globos', 'fondo', 'volcan', 'azotea', 'pueblo', null]

const DE_NOCHE = { cielo: 0, sol: 0, cinta: undefined, lleva: 0 }
const tope = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const suave = (x) => x * x * (3 - 2 * x)

export function abreCuaderno(canvas, { ruta = './cuaderno/', color = () => 'naranja', quieto = false, manual = false, alPintar = () => {}, alMedir = () => {}, encajaEn = globalThis.encaja } = {}) {
  let v
  try {
    v = vidrio(canvas, { manual })
  } catch (e) {
    console.warn('El cuaderno se queda en fotos:', e.message)
  }
  if (!v) return null

  const poca = (navigator.deviceMemory || 8) <= 3
  let lado
  let W = 0
  let H = 0
  let dpr = 1
  let sitio = { x: 0, y: 0, w: 1, h: 1 }
  let base = sitio // donde cae la foto
  const lupa = { p: 0, meta: 0, a: null } // acercarse a la lámpara: { x, y, alto }
  let pos = 0
  let meta = 0
  let vel = 0
  let hora = 0
  let marco = 0
  let antes = 0
  let oculta = false
  let sucio = true
  let pide = () => {}

  // ── Colores: cada hoja tiene el suyo, y el que se está yendo ──
  const pixeles = new Uint8Array(256 * 4 * FILAS)
  const filas = HOJAS.map((_, i) => ({ id: null, ahora: i, onda: 0, plastico: '#d8cfc0' }))
  let rampas
  // siete renglones de paso para los colores que se van; el 15 es la luna
  let libre = 0
  const pon = (y, r) => {
    renglon(r, pixeles, y * 1024)
    if (rampas) v.fila(rampas, y, pixeles.subarray(y * 1024, y * 1024 + 1024))
  }
  pon(15, RAMPAS.luna)
  pon(16, DIA)
  pon(17, SOMBRA)

  // ── Lo que ya llegó ──
  let quietas = [] // { t, fondo, pata }
  let tiras = []
  let rollos = [] // { n, t, hay:[…], total, listo }
  const archivos = new Map() // las cintas ya bajadas, todavía empacadas
  let pueblo = null // { p, meta }
  let aldea = null // el pueblo ya parado, en una foto más fina que su cinta: ahí se queda de fondo de tu lámpara
  let peli = null
  let saltada = false
  const claros = new Map() // las hojas de día que ya están aquí: { t }
  let dia = null // { i, meta, cielo, sol, imprime, cinta }: qué tan claro está y por dónde va el sol, de 0 a 1. `cinta`: si se va a ver caminar

  // Lo que no llegó se vuelve a pedir, cada vez con más calma: a los 2 segundos, a los 4, a los 8…
  const fallo = new Map()
  const falla = (n) => fallo.set(n, { veces: (fallo.get(n)?.veces || 0) + 1, hora: performance.now() })
  const yaToca = (n) => !fallo.has(n) || performance.now() - fallo.get(n).hora > 1000 * 2 ** Math.min(6, fallo.get(n).veces)
  const red = navigator.connection || {}
  const medida = red.saveData || /2g|3g/.test(red.effectiveType || '') // con poca red se queda en las tiras, que son una sola foto
  const trae = async (nombre, priority = 'auto') => {
    if (!archivos.has(nombre)) {
      archivos.set(nombre, nombre.endsWith('.mp4') ? baja(ruta + lado + '/' + nombre, { priority }) : (async () => {
        const r = await fetch(ruta + lado + '/' + nombre, { priority })
        if (!r.ok) throw new Error(nombre + ' ' + r.status)
        return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
      })())
      archivos.get(nombre).then((x) => x.entera).catch(() => archivos.delete(nombre))
    }
    return archivos.get(nombre)
  }
  const foto = async (nombre) => {
    const era = lado
    const b = await trae(nombre)
    if (era !== lado) return null
    const t = v.una(b.width, b.height)
    v.copia(b, t, b.width, b.height)
    const mide = [b.width, b.height]
    b.close?.()
    archivos.delete(nombre)
    return { t, mide }
  }
  const pideQuieta = (i) => (quietas[i] ??= yaToca(HOJAS[i]) ? (() => {
    const q = { t: null }
    q.llega = foto(HOJAS[i] + '.webp').then((r) => {
      if (!r) return
      q.t = r.t
      q.desde = hora
      sucio = true
      pide()
      if (!quieto) {
        foto(HOJAS[i] + '.fondo.webp').then((f) => f && (q.fondo = f.t), () => {})
        pideRollo(HOJAS[i] + '.pata', i)
      }
    }).catch(() => {
      falla(HOJAS[i])
      quietas[i] = undefined
    })
    return q
  })() : undefined)
  const pideTira = (i) => (tiras[i] ??= yaToca('tira' + i) ? (() => {
    const q = { t: null }
    foto(`${HOJAS[i]}-${HOJAS[i + 1]}.tira.webp`).then((r) => {
      if (!r) return
      q.t = r.t
      q.trama = lado === 'alta' ? [6, 2] : [4, 3]
      sucio = true
      pide()
    }).catch(() => {
      falla('tira' + i)
      tiras[i] = undefined
    })
    return q
  })() : undefined)

  /** Trae una cinta y la pasa completa a la tarjeta. `hoja`: a quién le sirve, para saber cuál soltar cuando falte lugar. */
  function pideRollo(nombre, hoja, { anillo = 0 } = {}) {
    let r = rollos.find((x) => x.nombre === nombre)
    if (r && !(r.rota && yaToca(nombre))) return r
    if (r) suelta(r)
    r = { nombre, hoja, hay: [], van: 0, total: 0, t: null, listo: false, era: lado, cabeza: 0, anillo }
    rollos.push(r)
    ;(async () => {
      const f = await formato()
      if (!f || r.era !== lado) return
      const ficha = await trae(`${nombre}.${f}.mp4`)
      if (r.fuera || r.era !== lado) return
      r.ficha = ficha
      const cada = poca && !anillo && ficha.n > 40 ? 2 : 1 // con poca memoria se guarda uno de cada dos: se ve casi igual y ocupa la mitad
      r.total = Math.ceil(ficha.n / cada)
      r.capas = anillo || r.total
      r.t = v.serie(ficha.ancho, ficha.alto, r.capas)
      r.corre = corre(ficha, (c, k) => {
        if (r.fuera || k % cada) return
        k /= cada
        v.copia(c, r.t, ficha.ancho, ficha.alto, k % r.capas)
        r.hay[k] = true
        r.van = k + 1
        if (k === r.total - 1) r.listo = true
        sucio = true
        pide()
      }, { hasta: () => Math.min(ficha.llegan(), anillo ? r.cabeza + anillo - 2 : Infinity), alFallar: () => rompe(r) })
      ficha.alLlegar = () => r.corre.sigue()
      ficha.entera.catch(() => r.listo || r.fuera || rompe(r))
      r.avisa?.()
    })().catch(() => rompe(r))
    return r
  }
  const rompe = (r) => {
    r.rota = true
    falla(r.nombre)
  }
  const suelta = (r) => {
    r.fuera = true
    r.corre?.cierra()
    v.suelta(r.t)
    rollos.splice(rollos.indexOf(r), 1)
  }
  const cambio = (i) => `${HOJAS[i]}-${HOJAS[i + 1]}`
  const pidePueblo = () => {
    pideRollo('pueblo', 6)
    if (aldea || !yaToca('aldea')) return
    const q = (aldea = { t: null })
    foto('pueblo.webp').then((r) => {
      if (aldea !== q) return r && v.suelta(r.t)
      q.t = r?.t
      sucio = true
      pide()
    }).catch(() => {
      falla('aldea')
      if (aldea === q) aldea = null
    })
  }

  /** La hoja de día: su foto fina y, si el aparato puede, el sol moviéndose. */
  function pideDia(i) {
    const n = CON_DIA[i]
    if (!n) return
    if (!claros.has(i) && yaToca(n + '.dia.webp')) {
      const q = { t: null }
      claros.set(i, q)
      foto(n + '.dia.webp').then((r) => {
        if (claros.get(i) !== q) return r && v.suelta(r.t)
        q.t = r?.t
        sucio = true
        pide()
      }).catch(() => {
        falla(n + '.dia.webp')
        if (claros.get(i) === q) claros.delete(i)
      })
    }
    if (!quieto && !medida) pideRollo(n + '.dia', i)
  }
  const alba = () => rollos.find((r) => r.nombre === CON_DIA[dia.i] + '.dia')
  /** Con qué amanece: con el sol caminando si ya llegó o está por llegar, y si no, con la pura foto. Se decide una vez: a medio camino el sol no puede brincar. */
  function decide(dt) {
    dia.lleva += dt
    const r = alba()
    if (r?.listo) dia.cinta = true
    else if (claros.get(dia.i)?.t && (quieto || medida || !r || r.rota || dia.lleva > 1.4)) dia.cinta = false
  }

  /** Qué se va necesitando según en qué hoja vas. Lo de enfrente primero, luego lo de atrás. */
  function surte() {
    if (oculta || peli) return
    const i = Math.round(pos)
    const va = meta >= pos - 0.001 ? 1 : -1
    pideQuieta(i)
    if (quieto) {
      for (const k of [i + 1, i - 1]) if (HOJAS[k]) pideQuieta(k)
      return
    }
    if (!quietas[i]?.t && pos === Math.round(pos)) return
    // lo que se soltó por estar lejos o por girar el celular, y ya hace falta otra vez
    if (quietas[i]?.t) pideRollo(HOJAS[i] + '.pata', i)
    if (pueblo?.meta) pidePueblo()
    const usa = [Math.floor(tope(pos, 0, HOJAS.length - 1.001)), va > 0 ? i : i - 1, va > 0 ? i - 1 : i, va > 0 ? i + 1 : i - 2].filter((k, n, L) => k >= 0 && k < HOJAS.length - 1 && L.indexOf(k) === n)
    for (const k of usa.slice(0, 2)) pideTira(k)
    const caben = poca ? 1 : lado === 'ancha' ? 3 : 2
    const quiero = usa.slice(0, caben).map(cambio)
    for (const r of [...rollos]) {
      if (r.nombre.includes('-') && !quiero.includes(r.nombre) && rollos.filter((x) => x.nombre.includes('-')).length >= caben) suelta(r)
      else if (r.nombre.endsWith('.pata') && Math.abs(r.hoja - pos) > 1.6) suelta(r)
      else if (r.nombre.endsWith('.dia') && Math.abs(r.hoja - pos) > 0.9) suelta(r)
    }
    for (const [k, q] of claros) if (Math.abs(k - pos) > 0.9) (v.suelta(q.t), claros.delete(k))
    const espera = rollos.find((r) => r.nombre.includes('-') && !r.listo && !r.rota)
    const falta = medida ? null : quiero.find((n) => !rollos.some((r) => r.nombre === n))
    // una a la vez: la que estás viendo no compite con la que sigue
    if (falta && (!espera || falta === quiero[0])) pideRollo(falta, HOJAS.indexOf(falta.split('-')[0]))
    for (const r of rollos) if (r.rota && !r.anillo && yaToca(r.nombre)) return void pideRollo(r.nombre, r.hoja)
    // y cuando te quedas en una hoja, su día: así amanece en cuanto la apagas
    if (dia?.meta || (!medida && !espera && Math.abs(pos - i) < 0.01 && Math.abs(meta - i) < 0.01 && rollos.some((r) => r.nombre === quiero[0] && r.listo) && (i !== 6 || pueblo?.p === 1))) pideDia(dia?.meta ? dia.i : i)
    for (const k of [i + va, i - va]) if (HOJAS[k]) pideQuieta(k)
    quietas.forEach((q, k) => {
      if (q?.t && Math.abs(k - pos) > 2.6) {
        v.suelta(q.t)
        v.suelta(q.fondo)
        quietas[k] = undefined
      }
    })
    for (let k = 0; k < HOJAS.length - 1; k++) if (Math.abs(k - i) < 3) pideTira(k)
    // con lo de aquí listo, lo demás se va bajando de a uno: cuando llegues ya no se le pide nada a la red
    if (!medida && !adelantando && !rollos.some((r) => !r.listo && !r.rota && !r.nombre.endsWith('.pata'))) adelanta()
  }
  let adelantando = false
  let adelantado = null // de qué lado ya se trajeron las fotos
  async function adelanta() {
    if (adelantando) return
    adelantando = true
    const era = lado
    const f = await formato()
    const sigue = () => era === lado && !oculta
    // las fotos, por si brincas con las pestañas; y las cintas que faltan
    if (adelantado !== lado) {
      adelantado = lado
      for (const h of HOJAS) if (sigue()) await fetch(`${ruta}${era}/${h}.webp`, { priority: 'low' }).catch(() => {})
    }
    if (f) for (let k = 0; k < HOJAS.length - 1 && sigue(); k++) {
      const n = `${cambio(k)}.${f}.mp4`
      if (archivos.has(n) || !yaToca(n)) continue
      await trae(n, 'low').then((x) => x.entera).catch(() => falla(n))
      await new Promise((r) => setTimeout(r, 120))
    }
    adelantando = false
  }

  // ── Tamaño: celular con su foto de pie, compu con la suya acostada ──
  function mide() {
    const w = canvas.clientWidth || innerWidth
    const h = canvas.clientHeight || innerHeight
    const L = encajaEn(w, h).lado
    const d = Math.min(devicePixelRatio || 1, poca ? 1.5 : L === 'alta' ? 2.2 : 1.6)
    if (L !== lado) {
      lado = L
      for (const r of [...rollos]) suelta(r)
      quietas.forEach((q) => q && (v.suelta(q.t), v.suelta(q.fondo)))
      tiras.forEach((q) => q && v.suelta(q.t))
      v.suelta(aldea?.t)
      aldea = null
      for (const q of claros.values()) v.suelta(q.t)
      claros.clear()
      if (dia) Object.assign(dia, DE_NOCHE)
      quietas = []
      tiras = []
      archivos.clear()
    }
    if (w !== W || h !== H || d !== dpr) {
      W = w
      H = h
      dpr = d
      canvas.width = Math.round(w * d)
      canvas.height = Math.round(h * d)
    }
    const { x, y, w: a, h: b } = encajaEn(w, h)
    base = { x, y, w: a, h: b }
    encaja()
    sucio = true
    alMedir({ lado, ...base, W, H })
    surte()
    pide()
  }

  /** Con la lupa, la lámpara queda en medio de `a` y del alto que se pida. */
  function encaja() {
    sitio = base
    if (!lupa.a || lupa.p < 1e-4) return
    const L = lado === 'alta' ? { y: 0.528, alto: 0.3 } : { y: 0.545, alto: 0.436 } // dónde está y qué tan alta sale una lámpara de 28 cm
    const p = suave(lupa.p)
    const k = Math.exp(Math.log(lupa.a.alto / (base.h * L.alto)) * p)
    const [x0, y0] = [base.x + base.w / 2, base.y + base.h * L.y]
    const [x1, y1] = [x0 + (lupa.a.x - x0) * p, y0 + (lupa.a.y - y0) * p]
    sitio = { x: x1 - (base.w * k) / 2, y: y1 - base.h * k * L.y, w: base.w * k, h: base.h * k }
  }

  // ── Lo que se mueve solo ──
  const luces = HOJAS.map(() => ({ v: 1, meta: 1, t: 9 }))
  const asoma = { x: 0, y: 0, mx: 0, my: 0 }
  let luna = 0.12
  let sombra = 0
  let onda = null
  /** Un foco que se prende: golpe, casi se va, y se queda. */
  const enciende = (t) => (t < 0.05 ? t * 11 : t < 0.11 ? 0.1 : t < 0.5 ? 0.5 + 0.56 * suave((t - 0.11) / 0.39) : 1 + 0.06 * Math.max(0, 1 - (t - 0.5) * 4))
  const vivo = () => Math.abs(meta - pos) > 1e-5 || lupa.p !== lupa.meta || luces.some((l) => l.v !== l.meta) || onda || peli || (pueblo && pueblo.p !== pueblo.meta) || (dia && (dia.imprime || (dia.meta ? dia.cinta !== undefined && Math.min(dia.sol, dia.cielo) < 1 : true))) || Math.abs(asoma.mx - asoma.x) + Math.abs(asoma.my - asoma.y) > 1e-4

  function avanza(dt) {
    hora += dt
    // la hoja persigue al dedo con tantita inercia
    if (quieto) pos = meta
    else {
      const k = 140
      const c = 2 * Math.sqrt(k) * 0.96
      for (let i = 0; i < 2; i++) {
        vel += ((meta - pos) * k - vel * c) * (dt / 2)
        pos += vel * (dt / 2)
      }
      if (Math.abs(meta - pos) < 2e-4 && Math.abs(vel) < 2e-3) {
        pos = meta
        vel = 0
      }
    }
    for (const l of luces) if (l.v !== l.meta) {
      l.t += dt
      if (l.meta > 0) l.v = l.t > 0.8 ? 1 : enciende(l.t)
      else l.v = l.t > 0.34 ? 0 : (1 - l.t / 0.34) ** 2.4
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
      // primero aclara el cielo, y cuando ya se ve algo entra el sol: camina rápido y se va asentando. De regreso se va por donde vino
      if (dia.meta && dia.cinta === undefined) decide(dt)
      const va = dia.meta && dia.cinta !== undefined ? 1 : 0
      dia.cielo = tope(dia.cielo + tope(va - dia.cielo, -dt * 2.4, dt * 1.3))
      if (quieto) dia.sol = va
      else if (!va) dia.sol = Math.max(0, dia.sol - dt * 1.2)
      else if (dia.cielo > 0.22) dia.sol = dia.sol > 0.9985 ? 1 : dia.sol + (1 - dia.sol) * (1 - Math.exp(-dt * 2.1))
      if (dia.imprime) dia.imprime = dia.imprime < 0.26 ? 0 : dia.imprime - dt * 0.66
      if (!dia.meta && !dia.cielo) dia = null
    }
    if (pueblo) pueblo.p += tope(pueblo.meta - pueblo.p, -dt * 2.2, dt / 1.5)
    const s = 1 - Math.exp(-dt * 5)
    asoma.x += (asoma.mx - asoma.x) * s
    asoma.y += (asoma.my - asoma.y) * s
  }

  function pinta() {
    sucio = false
    const N = HOJAS.length - 1
    const p = tope(pos, 0, N)
    const i = Math.min(N - 1, Math.floor(p))
    const f = p - i
    const [i0, i1] = [i, i + 1]
    const u = {
      uPantalla: [canvas.width, canvas.height], uEncaja: [sitio.x * dpr, sitio.y * dpr, sitio.w * dpr, sitio.h * dpr],
      uHora: hora % 97, uSombra: sombra, uFiloC: 0.1, uFiloQ: 0.05, uPrende: [0, 0, luna], uPeso: [0, 0, 0], uCuadro: [0, 0, 0, 0], uTrama: [6, 2], uPata: [0, 0, 0, 0], uRect0: [0, 0, 0, 0], uRect1: [0, 0, 0, 0],
      uAsoma: [0, 0], uSol: [...SOL[lado], ...SOL[lado]], uOnda: [0, 0, 0, 0], uDia: [0, 0, 0], uOro: [1, 1, 0], uHoras: [0, 0, 0, 1],
    }
    const tex = { uRampa: rampas }
    // el foco respira tantito
    const late = quieto ? 1 : 1 + 0.012 * Math.sin(hora * 7.3) * Math.sin(hora * 2.1) + 0.006 * Math.sin(hora * 23)
    const fila = (k) => [filas[k].ahora, filas[k].era ?? filas[k].ahora]
    u.uFilas = [...fila(i0), ...fila(i1)]
    u.uPrende = [luces[i0].v * late, luces[i1].v * late, luna * (1 + 2.6 * (1 - Math.min(1, luces[f < 0.5 ? i0 : i1].v)))]
    if (onda) u.uOnda = [onda.i === i0 ? onda.r : 0, onda.i === i1 ? onda.r : 0, 0, 0]

    const rollo = (nombre, parte, k = null) => {
      const r = rollos.find((x) => x.nombre === nombre && x.t)
      if (!r) return false
      k ??= parte * (r.total - 1)
      let a = Math.floor(k)
      let b = Math.min(r.total - 1, a + 1)
      const m0 = k - a
      let m = peli ? (r.ficha.colores?.some(([n]) => n === b) ? 0 : m0) : m0 + ((m0 < 0.5 ? 0 : 1) - m0) * (1 - tope(Math.abs(vel) / 0.5))
      const hay = (x) => r.hay[x] && (r.listo || r.capas === r.total || x > r.cabeza - 2)
      if (!hay(a) || !hay(b)) { // el más cercano que ya esté
        let d = 1
        while (d < r.total && !hay(a - d) && !hay(a + d)) d++
        if (d > 5) return false
        a = b = hay(a) ? a : hay(a - d) ? a - d : a + d
        m = 0
      }
      tex.uCinta = r.t
      u.uCuadro = [a % r.capas, b % r.capas, m, 2]
      return true
    }

    if (peli) {
      if (rollo(peli.nombre, 0, peli.k)) u.uPeso = [0, 0, 1]
      const toma = peli.toma
      u.uFilas = [toma, toma, 14, 14]
      u.uPrende = [1, 1, luna]
      const s = tope((peli.k - (peli.total - 6)) / 5)
      if (s > 0 && quietas[0]?.t) {
        tex.uQuieta0 = quietas[0].t
        u.uPeso = [s, 0, 1 - s]
      }
    } else if (pueblo && pueblo.p > 0 && i0 === 6 && f < 0.02 && (rollo('pueblo', pueblo.p) || (aldea?.t && quietas[6]?.t))) {
      const con = Boolean(tex.uCinta) // sin su cinta, la hoja en blanco se vuelve pueblo de a poco
      const s = !aldea?.t ? 0 : con ? tope((pueblo.p - 0.95) / 0.05) : suave(pueblo.p)
      u.uPeso = con ? [s, 0, 1 - s] : [1 - s, s, 0]
      if (con && s) tex.uQuieta0 = aldea.t
      if (!con) {
        tex.uQuieta0 = quietas[6].t
        tex.uQuieta1 = aldea.t
        u.uFilas = [...fila(6), ...fila(6)]
        u.uPrende[1] = u.uPrende[0]
      }
    }
    else {
      // al principio y al final del cambio manda la foto quieta, que es más fina; en medio, la cinta
      const g = suave(tope((f - 0.1) / 0.8)) // con un descanso en cada orilla: el dedo se puede mover tantito sin que nada pase
      const q0 = quietas[i0]?.t && 1
      const q1 = quietas[i1]?.t && 1
      let c = g > 0 && g < 1 ? 1 : 0
      if (c && !rollo(cambio(i0), g)) {
        const t = tiras[i0]
        if (t?.t) {
          const z = g * 11
          tex.uTira = t.t
          u.uTrama = t.trama
          u.uCuadro = [Math.floor(z), Math.min(11, Math.floor(z) + 1), z - Math.floor(z), 1]
        } else c = 0
      }
      if (c) {
        const a = q0 ? 1 - tope(g / 0.037) : 0
        const b = q1 ? tope((g - 0.963) / 0.037) : 0
        u.uPeso = [a, b, 1 - a - b]
      } else {
        // sin cinta ni tira, una foto se vuelve la otra. Y si no ha llegado ninguna, se queda lo que estaba: mejor eso que un hoyo negro
        if (!q0 && !q1) return
        const m = q0 && q1 ? g : q1 ? 1 : 0
        u.uPeso = [1 - m, m, 0]
      }
      if (u.uPeso[0]) tex.uQuieta0 = quietas[i0]?.t
      if (u.uPeso[1]) tex.uQuieta1 = quietas[i1]?.t
      ;[[i0, 0], [i1, 1]].forEach(([h, n]) => {
        const q = quietas[h]
        if (!u.uPeso[n] || !q) return
        if (q.fondo && !quieto) {
          tex['uFondo' + n] = q.fondo
          u.uAsoma = [asoma.x, asoma.y]
        }
        const r = rollos.find((x) => x.nombre === HOJAS[h] + '.pata' && x.listo)
        if (r && !quieto) {
          tex['uPata' + n] = r.t
          u['uRect' + n] = r.ficha.rect
          u.uPata[n * 2] = (hora * r.ficha.fps_) % r.total
          u.uPata[n * 2 + 1] = r.total
        }
      })
      // si una de las dos hojas no trae profundidad, ninguna se asoma: así no hay brinco
      if ((u.uPeso[0] && !quietas[i0]?.fondo) || (u.uPeso[1] && !quietas[i1]?.fondo)) u.uAsoma = [0, 0]
    }
    // De día. En cuanto empiezas a voltear la hoja se vuelve a hacer de noche, y ya es la luna la que se queda
    let claro = 0
    if (dia && !peli && dia.cinta !== undefined) claro = suave(dia.cielo) * (1 - tope((Math.abs(p - dia.i) - 0.004) / 0.085))
    if (claro > 0) {
      const r = dia.cinta && alba()
      const fina = claros.get(dia.i)?.t
      const k = r ? dia.sol * (r.total - 1) : 0
      const a = Math.floor(k)
      if (r) tex.uAlba = r.t
      if (fina) tex.uClaro = fina
      u.uHoras = [a, r ? Math.min(r.total - 1, a + 1) : 0, k - a, !r ? 1 : fina ? tope((dia.sol - 0.985) / 0.0135) : 0]
      u.uDia = [claro * (r ? 1 : suave(dia.sol)), claro, claro]
      const bajo = suave(1 - dia.sol)
      u.uOro = [1 - 0.24 * bajo, 1 - 0.5 * bajo, dia.imprime]
      u.uPrende[2] *= 1 - claro
      const f = quietas[dia.i]?.fondo
      if (f && !quieto) {
        tex.uFondoC = f
        u.uAsoma = [asoma.x, asoma.y]
      } else u.uAsoma = [0, 0]
      if (claro > 0.999 && !luces[dia.i].v) u.uPeso = [0, 0, 0] // ya no queda nada de la noche: no se calcula
    }
    v.pinta(tex, u)
    alPintar({ pos: p, hoja: Math.round(p), luz: luces[Math.round(p)].v, dia: claro, sol: dia ? dia.sol : 0 })
  }

  // ── El compás ──
  let ultimo = 0
  let ocioso = 0
  function cuadro(t) {
    marco = 0
    const dt = Math.min(0.05, antes ? (t - antes) / 1000 : 0.016)
    antes = t
    if (oculta) return (antes = 0)
    avanza(dt)
    if (peli) peli.paso(t)
    pinta()
    if (t - ultimo > 180) {
      ultimo = t
      surte()
    }
    ocioso = vivo() ? 0 : ocioso + dt
    if (!quieto && ocioso < 90) pide()
    else if (vivo()) pide()
    else antes = 0
  }
  pide = () => {
    if (!marco && !oculta && !manual) marco = requestAnimationFrame(cuadro)
  }

  rampas = v.rampas(pixeles)
  HOJAS.forEach((_, i) => {
    const c = color(i)
    filas[i].id = c
    pon(i, typeof c === 'string' ? RAMPAS[c] || RAMPAS.naranja : c)
  })
  pon(14, RAMPAS.sello)

  // Si el sistema le quita la tarjeta a la página, se arma otra vez con lo que ya está bajado
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    oculta = true
  })
  canvas.addEventListener('webglcontextrestored', () => {
    v.arma()
    rampas = v.rampas(pixeles)
    rollos.forEach((r) => ((r.fuera = true), r.corre?.cierra()))
    rollos = []
    quietas = []
    tiras = []
    aldea = null
    claros.clear()
    if (dia) Object.assign(dia, DE_NOCHE)
    oculta = false
    mide()
  })

  mide()
  const toca = () => {
    ocioso = 0
    pide()
  }

  return {
    get pos() { return pos },
    get lado() { return lado },
    get sitio() { return sitio },
    /** Lo mismo, sin la lupa. */
    get base() { return base },
    get lista() { return Boolean(quietas[Math.round(pos)]?.t) },
    /** La primera foto ya está en la tarjeta. */
    primera: () => pideQuieta(Math.round(pos))?.llega ?? Promise.resolve(),
    mide,
    /** A qué hoja ir. Con `ya`, sin recorrido. */
    va(p, { ya = false } = {}) {
      meta = tope(p, 0, HOJAS.length - 1)
      if (ya) {
        pos = meta
        vel = 0
        surte()
      }
      toca()
    },
    /** El color de una hoja. Si la estás viendo, el nuevo sale del foco hacia afuera. `muestra`: de qué color es su plástico apagado. */
    color(i, id, { ya = false, muestra } = {}) {
      const f = filas[i]
      if (muestra && muestra !== f.plastico) {
        if (dia?.i === i) {
          pon(19, plastico(f.plastico))
          pon(18, plastico(muestra))
          dia.imprime = ya || quieto ? 0 : 0.78
        }
        f.plastico = muestra
        toca()
      }
      if (f.id === id) return
      const r = typeof id === 'string' ? RAMPAS[id] || RAMPAS.naranja : id
      if (ya || quieto || Math.abs(pos - i) > 0.4 || !luces[i].meta) {
        pon(f.ahora, r)
      } else {
        const nueva = 8 + (libre = (libre + 1) % 6)
        pon(nueva, RAMPAS[f.id] || (typeof f.id === 'object' && f.id) || RAMPAS.naranja)
        f.era = nueva
        pon(f.ahora, r)
        onda = { i, r: 0.02 }
      }
      f.id = id
      sucio = true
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
    amanece(i, si = true, { ya = false } = {}) { // con `ya` solo se puede anochecer: para amanecer primero tiene que llegar la foto
      if (!CON_DIA[i] || (i === 6 && si && !pueblo?.meta)) return
      if (!si) {
        if (dia) dia.meta = 0
        if (ya) dia = null
        return toca()
      }
      if (dia?.i !== i) {
        dia = { i, meta: 1, imprime: 0, ...DE_NOCHE }
        pon(18, plastico(filas[i].plastico))
      }
      dia.meta = 1
      pideDia(i)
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
      asoma.mx = tope(x, -1, 1) * 0.034
      asoma.my = tope(y, -1, 1) * 0.016
      toca()
    },
    /** El pueblo que se para alrededor de tu lámpara. */
    pueblo(si) {
      if (si && !pueblo) {
        pidePueblo()
        pueblo = { p: 0, meta: 1 }
      } else if (pueblo) pueblo.meta = si ? 1 : 0
      toca()
    },
    preparaPueblo: pidePueblo,
    get puebloVa() { return pueblo ? pueblo.p : 0 },
    /** La apertura: se lee al vuelo, porque solo se ve una vez. Regresa cuando acaba. */
    async abre({ alSalir } = {}) {
      saltada = false
      pideQuieta(0)
      const nombre = (await conChip()) ? 'apertura' : 'apertura.24'
      if (saltada) return false
      return new Promise((sale) => {
        const r = pideRollo(nombre, 0, { anillo: 14 })
        const t0 = performance.now()
        const acaba = (bien) => {
          if (!peli) return
          peli = null
          setTimeout(() => rollos.includes(r) && suelta(r), 400)
          toca()
          sale(bien)
        }
        peli = {
          nombre, k: 0, total: 1, tarde: 0, toma: filas[0].ahora,
          paso(t) {
            if (r.rota || r.fuera || (!r.hay[3] && performance.now() - t0 > 3500)) return acaba(false)
            if (!r.t || !r.hay[Math.min(r.total - 1, 3)]) return
            const dt = Math.min(0.12, (t - (peli.antes ?? t)) / 1000)
            peli.antes = t
            peli.total = r.total
            const fps = r.ficha.fps_ || 24
            // si el aparato no alcanza a leerla, espera el cuadro en lugar de brincárselo. Si se atrasa mucho, mejor se entra a la página
            const quiere = peli.k + dt * fps
            peli.k = Math.min(quiere, r.van - 1.001, r.total - 1)
            peli.tarde += (quiere - peli.k) / fps
            if (peli.tarde > 2.5 && peli.k < r.total - 1.01) return acaba(false)
            r.cabeza = Math.floor(peli.k)
            // los renglones 8 a 13 son de paso: aquí guardan el color de cada toma
            const n = (r.ficha.colores || []).filter(([de]) => de <= peli.k).length - 1
            if (n > 0 && n !== peli.va) {
              const ultima = n === r.ficha.colores.length - 1
              if (!ultima) pon(7 + n, RAMPAS[r.ficha.colores[n][1]])
              peli.toma = ultima ? filas[0].ahora : 7 + n
            }
            peli.va = n
            r.corre?.sigue()
            alSalir?.(peli.k / (r.total - 1))
            if (peli.k >= r.total - 1.01) acaba(true)
          },
          corta: () => acaba(false),
        }
        toca()
      })
    },
    salta() {
      saltada = true
      peli?.corta()
    },
    sombra(k) {
      sombra = k
      sucio = true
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
      if (peli) peli.paso(performance.now())
      surte()
      pinta()
    },
    /** Para saber cómo va. */
    get cuentas() {
      return { lado, dpr, pos, rollos: rollos.map((r) => `${r.nombre} ${r.hay.filter(Boolean).length}/${r.total}${r.rota ? ' rota' : ''}`), quietas: quietas.map((q) => (q?.t ? 1 : 0)).join(''), tiras: tiras.map((q) => (q?.t ? 1 : 0)).join(''), dia: dia && { ...dia } }
    },
  }
}
