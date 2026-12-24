/* Una cinta: los cuadros de un cambio de hoja, empacados como video y listos para ir y venir con el dedo.

   Un <video> no sirve para esto: cada vez que se le pide otro momento se traba. Aquí el chip de video los lee de corrido y cada uno se
   guarda en la tarjeta en un solo tono. Cuando la hoja se mueve ya nomás se escoge cuál enseñar, y eso no cuesta nada.

   El archivo es un MP4 como cualquiera (lo arma herramientas/empaca.py) y se puede abrir en cualquier reproductor: se ve en gris porque el
   color se le pone en la página. */

const DOS = new TextDecoder()

export const hayLector = typeof VideoDecoder === 'function' && typeof EncodedVideoChunk === 'function'

let queLee
/** Cuál de los dos formatos lee este aparato: AV1 pesa la mitad, H.264 lo leen todos. */
export function formato() {
  return (queLee ??= (async () => {
    if (!hayLector) return null
    const sirve = async (codec, hardwareAcceleration) => {
      try {
        return (await VideoDecoder.isConfigSupported({ codec, codedWidth: 576, codedHeight: 1728, hardwareAcceleration })).supported
      } catch {
        return false
      }
    }
    const [av1Chip, h264] = await Promise.all([sirve('av01.0.08M.08', 'prefer-hardware'), sirve('avc1.64002a', 'no-preference')])
    if (av1Chip) return 'av1'
    if (h264) return 'h264'
    return (await sirve('av01.0.08M.08', 'no-preference')) ? 'av1' : null
  })())
}

/** Si el aparato tiene un chip que lee video. Con él alcanza para 48 cuadros por segundo; sin él, la película de 48 se atrasa y la de 24 no. */
export const conChip = async () => {
  const codec = (await formato()) === 'av1' ? 'av01.0.08M.08' : 'avc1.64002a'
  return hayLector && VideoDecoder.isConfigSupported({ codec, codedWidth: 576, codedHeight: 1728, hardwareAcceleration: 'prefer-hardware' }).then((x) => x.supported, () => false)
}

/** Abre un MP4 de una sola pista, sin copiarlo: qué trae y dónde está cada cuadro. */
export function lee(buf) {
  const v = new DataView(buf)
  const tipo = (p) => String.fromCharCode(v.getUint8(p), v.getUint8(p + 1), v.getUint8(p + 2), v.getUint8(p + 3))
  const cajas = (de, a) => {
    const L = {}
    while (de + 8 <= a) {
      const n = v.getUint32(de) || a - de
      L[tipo(de + 4)] ??= [de + 8, de + n]
      de += n
    }
    return L
  }
  const entra = (c, ...ruta) => ruta.reduce((x, t) => cajas(...x)[t] ?? (() => { throw new Error('Al MP4 le falta ' + t) })(), c)
  const moov = entra([0, buf.byteLength], 'moov')
  const stbl = entra(moov, 'trak', 'mdia', 'minf', 'stbl')
  const { stsd, stsz, stsc, stco, stss } = cajas(...stbl)
  const lista = (c, ancho, sale) => Array.from({ length: v.getUint32(c[0] + 4) }, (_, i) => sale(c[0] + 8 + i * ancho))
  // cómo viene: adentro de stsd está el video, y adentro del video los datos para configurar al lector
  const video = stsd[0] + 8
  const que = tipo(video + 4)
  const trae = cajas(video + 86, video + v.getUint32(video))
  const hex = (p) => v.getUint8(p).toString(16).padStart(2, '0')
  let codec
  let description
  if (que === 'avc1') {
    const [p, a] = trae.avcC
    codec = `avc1.${hex(p + 1)}${hex(p + 2)}${hex(p + 3)}`
    description = new Uint8Array(buf, p, a - p)
  } else {
    const p = trae.av1C[0]
    const uno = v.getUint8(p + 1)
    codec = `av01.${uno >> 5}.${String(uno & 31).padStart(2, '0')}${v.getUint8(p + 2) >> 7 ? 'H' : 'M'}.08`
  }
  // cuánto pesa cada cuadro, y en qué pedazo del archivo va
  const n = v.getUint32(stsz[0] + 8)
  const parejo = v.getUint32(stsz[0] + 4)
  const pesos = Array.from({ length: n }, (_, i) => parejo || v.getUint32(stsz[0] + 12 + i * 4))
  const llaves = new Set(stss ? lista(stss, 4, (p) => v.getUint32(p) - 1) : [0])
  const grupos = lista(stsc, 12, (p) => [v.getUint32(p) - 1, v.getUint32(p + 4)])
  const trozos = []
  lista(stco, 4, (p) => v.getUint32(p)).forEach((de, k) => {
    const caben = grupos.findLast(([desde]) => desde <= k)[1]
    for (let q = 0; q < caben && trozos.length < n; q++) {
      const i = trozos.length
      trozos.push({ data: new Uint8Array(buf, de, pesos[i]), type: llaves.has(i) ? 'key' : 'delta', timestamp: i * 1000 })
      de += pesos[i]
    }
  })
  // lo de más (dónde va, a qué velocidad, de qué color) viene en el comentario
  let mas = {}
  const m = new Uint8Array(buf, moov[0], moov[1] - moov[0])
  const c = m.findIndex((x, i) => x === 0xa9 && m[i + 1] === 0x63 && m[i + 2] === 0x6d && m[i + 3] === 0x74)
  if (c > 0) mas = JSON.parse(DOS.decode(m.subarray(c + 20, c + 4 + v.getUint32(moov[0] + c + 4))))
  return { codec, description, ancho: v.getUint16(video + 32), alto: v.getUint16(video + 34), n, trozos, ...mas }
}

/** Cuánto mide el archivo completo. Lo dice él mismo: primero viene el índice y luego una sola caja con todos los cuadros. Cero si todavía no se alcanza a saber. */
function cuantoMide(b, n) {
  const v = new DataView(b.buffer)
  for (let p = 0; p + 8 <= n; ) {
    const mide = v.getUint32(p)
    if (v.getUint32(p + 4) === 0x6d646174) return p + mide // «mdat»
    if (mide < 8) break
    p += mide
  }
  return 0
}
/** Baja una cinta y la entrega en cuanto se sabe qué trae: sus cuadros se van leyendo mientras llega lo demás, y la película no espera a bajar completa.
    `llegan()`: el último cuadro que ya está entero. `entera`: cuando acabó de bajar. */
export async function baja(url, op) {
  const r = await fetch(url, op)
  if (!r.ok) throw new Error(`${url} ${r.status}`)
  const lector = r.body?.getReader?.()
  if (!lector) {
    const f = lee(await r.arrayBuffer())
    return Object.assign(f, { llegan: () => f.n - 1, entera: Promise.resolve() })
  }
  let b = new Uint8Array(1 << 17)
  let n = 0
  let total = 0
  const mas = async () => {
    const { done, value } = await lector.read()
    if (done) {
      if (!total || n < total) throw new Error('La cinta llegó cortada')
      return false
    }
    if (total) { // ya hay lugar para todo, y los cuadros ya apuntan ahí: no se mueve
      b.set(value.subarray(0, b.length - n), n)
      n += value.length
      return true
    }
    if (n + value.length > b.length) {
      const q = new Uint8Array(Math.max(n + value.length, b.length * 2))
      q.set(b)
      b = q
    }
    b.set(value, n)
    n += value.length
    return true
  }
  while (!(total = cuantoMide(b, n))) await mas()
  if (total > b.length || total < b.length / 2) {
    const q = new Uint8Array(Math.max(total, n))
    q.set(b.subarray(0, n))
    b = q
  }
  const f = lee(b.buffer)
  const fines = f.trozos.map((t) => t.data.byteOffset + t.data.byteLength)
  let van = 0
  f.llegan = () => {
    while (van < fines.length && fines[van] <= n) van++
    return van - 1
  }
  f.entera = (async () => {
    while (await mas()) f.alLlegar?.()
    f.alLlegar?.()
  })()
  f.entera.catch(() => {})
  return f
}

/**
 * Lee la cinta y entrega sus cuadros en orden. `alLlegar(cuadro, i)` lo usa y lo suelta ahí mismo: el chip tiene pocos lugares y si uno
 * se queda ocupado, se detiene todo. Se le van dando poco a poco para no quitarle tiempo a la página.
 * `hasta()` dice cuál es el último cuadro que se puede leer por ahora; al cambiar, se le avisa con `sigue()`.
 */
export function corre(ficha, alLlegar, { alFallar = () => {}, hasta = () => Infinity } = {}) {
  const total = ficha.trozos.length
  let i = 0
  let van = 0
  let juntos = 5
  let vivo = true
  let lector
  let reloj
  const cierra = () => {
    vivo = false
    clearInterval(reloj)
    if (lector && lector.state !== 'closed') lector.close()
  }
  const sigue = () => {
    if (!vivo) return
    const tope = Math.min(total, hasta() + 1)
    while (i < tope && i - van < juntos) lector.decode(new EncodedVideoChunk(ficha.trozos[i++]))
    if (i === total && van < i) lector.flush().catch(() => {})
  }
  try {
    lector = new VideoDecoder({
      output(c) {
        const k = Math.round(c.timestamp / 1000)
        if (vivo) alLlegar(c, k)
        c.close()
        van++
        if (van === total) cierra()
        else sigue()
      },
      error(e) {
        cierra()
        alFallar(e)
      },
    })
    const { codec, description, ancho: codedWidth, alto: codedHeight } = ficha
    lector.configure({ codec, codedWidth, codedHeight, optimizeForLatency: true, ...(description && { description }) })
    // hay chips que no sueltan el primero hasta tener varios adentro: si se queda callado, se le dan más
    let antes = -1
    reloj = setInterval(() => {
      if (van === antes && i > van && juntos < 24) {
        juntos += 4
        sigue()
      }
      antes = van
    }, 90)
    sigue()
  } catch (e) {
    cierra()
    alFallar(e)
  }
  return { cierra, sigue }
}
