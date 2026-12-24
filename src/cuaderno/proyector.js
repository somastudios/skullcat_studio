/* El proyector: pasa las cintas de corrido, sin guardar la película en memoria.

   Cada cinta tiene un carrete, unos cuantos lugares en la tarjeta de video. Mientras la hoja está quieta se dejan leídos los primeros cuadros de
   la que sigue y de la de atrás: esos son los que siguen al dedo, y con ellos arranca sin esperar a nadie. Lo demás se lee al vuelo y va
   cayendo en los lugares que ya se vieron.

   Hay dos maneras de leer y no se confía en ninguna hasta verla funcionar en este aparato: cada cinta trae abajo dieciséis grises que ya se
   saben. Si salen un poco distintos, se corrigen. Si de plano no salen, se pasa a la otra manera, y si tampoco, la página cambia de hoja con
   pura luz. Quien usa el proyector nunca se entera de los tropiezos: nomás pregunta qué cuadro hay. */
import { sobra } from './mp4.js'

const hayLector = typeof VideoDecoder === 'function' && typeof EncodedVideoChunk === 'function'
const hayVideo = typeof HTMLVideoElement === 'function'
const FPS = 60

export function abreProyector(v, { pocas = false, sin = '', alLlegar = () => {}, alFallar = () => {} } = {}) {
  const maneras = [hayLector && !sin.includes('lector') && 'lector', hayVideo && !sin.includes('video') && 'video'].filter(Boolean)
  const cintas = new Set()
  let libres = [] // carretes que ya nadie usa
  let cola = []
  let tarea = null // la cinta que se está leyendo: { cinta, de, a, i }
  const dentro = new Map() // lo que ya se le dio al lector y no ha salido
  let lector = null
  let conf = ''
  let serie = 1
  let juntos = 4 // cuántos cuadros se le dan a la vez. Hay chips que no sueltan el primero hasta tener varios adentro
  let callado = 0
  let reloj = 0
  let fallas = 0
  let carta = null
  let ligero = false // no alcanza a leer 60: se brinca los cuadros de los que nadie depende y va a 30
  let ritmo = 0
  const motivos = []

  // ── Los carretes ──
  function carreteDe(w, h, capas) {
    const i = libres.findIndex((c) => c.w === w && c.h === h && c.capas === capas)
    return i < 0 ? { w, h, capas, t: v.serie(w, h, capas) } : libres.splice(i, 1)[0]
  }
  function regresa(c) {
    libres.push(c)
    while (libres.length > 2) v.suelta(libres.shift().t)
  }

  // ── Lo que va llegando ──
  function recibe(c, k, que) {
    const { t, w, h, capas } = c.carrete
    const lugar = k % capas
    if (c.hay[lugar] > k) return // uno que llega tarde no pisa al que ya va adelante
    v.copia(que, t, w, h, lugar, carta?.corrige)
    if (!carta && c.ficha.alto && !revisa(c, lugar, que)) return
    c.hay[lugar] = k
    if (k > c.ultimo) c.ultimo = k
    if (!c.lista && c.ultimo >= c.basta) c.lista = true
    alLlegar(c)
  }
  /** La carta de ajuste: ¿los grises que salen son los que se guardaron? */
  function revisa(c, lugar, que) {
    const { t, w, h } = c.carrete
    const r = v.renglon(t, lugar, w, h - 8)
    const mide = Array.from({ length: 16 }, (_, i) => {
      const x = Math.round(((i + 0.5) * w) / 16)
      let s = 0
      for (let d = -3; d <= 3; d++) s += r[(x + d) * 4]
      return s / 7
    })
    if (mide[15] - mide[0] < 120 || mide.some((x, i) => i && x < mide[i - 1] + 3)) {
      otraManera('la carta salió mal: ' + mide.map(Math.round).join(' '))
      return false
    }
    const peor = Math.max(...mide.map((x, i) => Math.abs(x - i * 17)))
    carta = { peor: +peor.toFixed(1), corrige: peor > 2.5 }
    if (carta.corrige) {
      v.corrige(mide)
      v.copia(que, t, w, h, lugar, true)
    }
    return true
  }

  // ── Primera manera: el chip de video, cuadro por cuadro ──
  function ponLector(f) {
    f.conf ??= `${f.codec} ${f.ancho}x${f.altura} ${f.description}`
    if (lector?.state === 'configured' && conf === f.conf) return
    if (!lector || lector.state === 'closed') {
      const este = (lector = new VideoDecoder({
        output(c) {
          if (este === lector) sale(c)
          c.close()
          if (este === lector) sigue()
        },
        error: (e) => este === lector && falla(e.message),
      }))
    }
    lector.configure({ codec: f.codec, codedWidth: f.ancho, codedHeight: f.altura, description: f.description })
    conf = f.conf
  }
  function sale(c) {
    callado = performance.now()
    const k = Math.round(c.timestamp / 1000)
    const q = dentro.get(k)
    if (!q) return
    dentro.delete(k)
    q.tarea.salen++
    q.tarea.primero ||= callado
    if (!q.tarea.fuera && !q.tarea.cinta.fuera) recibe(q.tarea.cinta, q.cuadro, c)
  }
  function sigue() {
    if (maneras[0] !== 'lector') return
    try {
      for (;;) {
        if (!tarea) {
          tarea = cola.shift()
          if (!tarea) return
          if (tarea.cinta.fuera) {
            tarea = null
            continue
          }
          Object.assign(tarea, { i: tarea.de, base: serie, salen: 0, primero: 0, cierra: false, espera: '' })
          serie += tarea.cinta.ficha.n + 2
          callado = performance.now()
          ponLector(tarea.cinta.ficha)
        }
        const { cinta: c } = tarea
        // a medio leer hizo falta otra: la que sigue empieza con un cuadro completo, así que no le estorba lo que quedó adentro
        if (tarea.fuera || c.fuera) {
          tarea = null
          continue
        }
        if (tarea.i >= tarea.a) {
          if (!tarea.cierra) {
            tarea.cierra = true
            const t = tarea
            lector.flush().then(() => acaba(t), () => {})
          }
          return
        }
        if (dentro.size >= juntos) return void (tarea.espera = '')
        const t = c.ficha.trozos[tarea.i]
        if (!c.ficha.llego(t)) return void (tarea.espera = 'red')
        if (t.cuadro >= c.cabeza + c.carrete.capas) return void (tarea.espera = 'lugar')
        tarea.i++
        if (ligero && !c.completa && sobra(t)) continue
        const k = tarea.base + t.cuadro
        dentro.set(k, { tarea, cuadro: t.cuadro })
        lector.decode(new EncodedVideoChunk({ type: t.llave ? 'key' : 'delta', timestamp: k * 1000, data: t.data }))
        reloj ||= setInterval(vigila, 120)
      }
    } catch (e) {
      falla(e.message)
    }
  }
  function acaba(t) {
    if (tarea !== t) return
    if (t.salen > 8 && callado > t.primero && !t.cinta.corre) {
      ritmo = Math.max(ritmo * 0.9, ((t.salen - 1) / (callado - t.primero)) * 1000)
      if (ritmo > 90) ligero = false
      else if (ritmo < 70) ligero = true
    }
    fallas = 0
    if (!t.cinta.fuera && !t.fuera && t.cinta.ultimo >= 0) t.cinta.lista = true
    tarea = null
    sigue()
  }
  function vigila() {
    if (!tarea && !dentro.size) return void (reloj = clearInterval(reloj) || 0)
    if (!dentro.size && !tarea?.cierra) return
    if (tarea?.espera === 'lugar' || tarea?.espera === 'red') return // no está callado: es que no se le ha dado más
    const va = performance.now() - callado
    if (va > 240 && juntos < 16) {
      juntos += 3
      sigue()
    }
    if (va > 2600) falla('se quedó callado')
  }
  function falla(motivo) {
    const t = tarea
    const ocioso = !t && !dentro.size // al chip se lo pueden quitar a una página que no lo está usando: eso no es una falla
    try {
      if (lector && lector.state !== 'closed') lector.close()
    } catch {}
    lector = null
    conf = ''
    dentro.clear()
    tarea = null
    if (ocioso || document.hidden) return void (t && !t.fuera && cola.unshift({ cinta: t.cinta, de: t.de, a: t.a }))
    motivos.push(motivo)
    if (++fallas > 2) return otraManera(motivo)
    if (t && !t.fuera && !t.cinta.fuera) cola.unshift({ cinta: t.cinta, de: t.de, a: t.a })
    setTimeout(sigue, 80)
  }

  // ── Segunda manera: un video como cualquiera ──
  function ponVideo(c) {
    c.ficha.entera.then(async () => {
      if (c.fuera || maneras[0] !== 'video') return
      const e = Object.assign(document.createElement('video'), { muted: true, defaultMuted: true, playsInline: true, preload: 'auto', disableRemotePlayback: true })
      for (const q of ['muted', 'playsinline']) e.setAttribute(q, '')
      c.url = URL.createObjectURL(new Blob([c.ficha.buf], { type: 'video/mp4' }))
      c.video = e
      e.src = c.url
      e.onerror = () => c.fuera || otraManera('video: ' + (e.error?.message || 'no abre'))
      try {
        await e.play() // hay teléfonos que no leen ni el primer cuadro hasta que se les pide correr
        e.pause()
        e.currentTime = 0
        await new Promise((r) => (e.seeking ? ((e.onseeked = r), setTimeout(r, 400)) : r()))
      } catch (x) {
        return void (c.fuera || otraManera('video: ' + x.message))
      }
      if (!c.fuera) recibe(c, 0, e)
    }, () => {})
  }

  function otraManera(motivo) {
    motivos.push(`${maneras[0]}: ${motivo}`)
    maneras.shift()
    fallas = 0
    carta = null
    cola = []
    tarea = null
    for (const c of [...cintas]) c.rota = true
    alFallar(motivo)
  }

  return {
    get manera() { return maneras[0] || null },
    get ligero() { return ligero },
    /** Deja una cinta lista para arrancar. `completa`: se guarda toda, para lo chico que se repite. */
    alista(ficha, { capas = pocas ? 10 : 12, completa = false } = {}) {
      const corte = ficha.trozos.findIndex((t, i) => i && t.llave) // hasta dónde llega el paquete de los primeros
      const caben = completa ? ficha.n : corte > 0 ? Math.max(capas, corte) : capas
      const c = { ficha, completa, carrete: carreteDe(ficha.ancho, ficha.altura, caben), hay: new Int32Array(caben).fill(-1), ultimo: -1, visto: -1, cabeza: 0, lista: false, corre: false, fuera: false, rota: false }
      c.corte = completa || corte < 0 ? ficha.n : corte
      c.basta = completa ? ficha.n - 1 : corte > 0 ? corte - 1 : Math.min(ficha.n, caben) - 6
      cintas.add(c)
      if (maneras[0] === 'lector') {
        cola.push({ cinta: c, de: 0, a: c.corte })
        const antes = ficha.alLlegar
        ficha.alLlegar = () => (antes?.(), sigue())
        sigue()
      } else if (maneras[0] === 'video' && !completa) {
        c.basta = 0
        ponVideo(c)
      } else c.rota = true
      return c
    },
    /** ¡Va! Lo que falta de esta cinta se lee antes que cualquier otra cosa. */
    arranca(c) {
      if (c.corre) return
      c.corre = true
      c.apuros = 0
      if (c.video) return void c.video.play().catch((e) => c.fuera || otraManera('video: ' + e.message))
      if (tarea && tarea.cinta !== c && !tarea.cinta.corre) {
        tarea.fuera = true
        cola.push({ cinta: tarea.cinta, de: tarea.de, a: tarea.a })
      }
      if (c.corte < c.ficha.n) {
        const i = cola.findIndex((t) => t.cinta === c) // si sus primeros todavía estaban formados, pasan juntos
        const suya = i < 0 ? [] : cola.splice(i, 1)
        cola.unshift(...suya, { cinta: c, de: c.corte, a: c.ficha.n })
      }
      sigue()
    },
    /** En qué lugar del carrete está el cuadro `k`, o el más reciente que haya antes. −1 si no hay ninguno. `c.visto` dice cuál fue. */
    cuadro(c, k) {
      const { capas, w, h } = c.carrete
      if (c.video && c.corre) {
        const e = c.video
        const n = Math.min(c.ficha.n - 1, Math.floor(e.currentTime * FPS + 0.02))
        if (n > c.ultimo && e.readyState >= 2) recibe(c, n, e)
        k = Math.max(k, n)
      }
      k = Math.max(0, Math.min(c.ficha.n - 1, Math.floor(k)))
      let q = k
      while (q >= 0 && q > k - capas && c.hay[q % capas] !== q) q--
      if (q < 0 || c.hay[q % capas] !== q) q = c.ultimo >= 0 && c.hay[c.ultimo % capas] === c.ultimo && c.ultimo <= k ? c.ultimo : -1
      if (q >= 0) c.visto = q
      if (c.corre && !c.completa && !c.video) {
        const antes = c.cabeza
        c.cabeza = Math.max(c.cabeza, Math.min(k, Math.max(q, 0)))
        if (c.cabeza !== antes) sigue()
        // si ya casi no hay delantera, de aquí en adelante se lee uno sí y uno no
        if (!ligero && k > c.corte && c.ultimo < c.ficha.n - 1 && c.ultimo - k < 2 && c.ficha.completa && ++c.apuros > 6) ligero = true
      }
      return q < 0 ? -1 : q % capas
    },
    suelta(c) {
      if (!c || c.fuera) return
      c.fuera = true
      cintas.delete(c)
      if (c.video) {
        c.video.onerror = null
        c.video.pause()
        c.video.removeAttribute('src')
        c.video.load()
        URL.revokeObjectURL(c.url)
      }
      regresa(c.carrete)
      if (tarea?.cinta === c) sigue()
    },
    /** Hay chips que se duermen: se despierta cuando el dedo toca, no cuando la hoja ya va corriendo. */
    despierta(ficha) {
      if (maneras[0] !== 'lector' || (lector && lector.state === 'configured')) return
      try {
        ponLector(ficha)
      } catch (e) {
        falla(e.message)
      }
    },
    /** Se perdió la tarjeta de video con todo lo que tenía. */
    olvida() {
      libres = []
      cola = []
      if (tarea) tarea.fuera = true
      for (const c of cintas) c.fuera = true
      cintas.clear()
    },
    get cuentas() {
      return { manera: maneras[0] || 'fotos', ritmo: Math.round(ritmo), ligero, carta: carta && (carta.corrige ? `corregida ${carta.peor}` : `bien ${carta.peor}`), juntos, motivos: motivos.slice(-4), cintas: cintas.size, carretes: cintas.size + libres.length }
    },
  }
}
