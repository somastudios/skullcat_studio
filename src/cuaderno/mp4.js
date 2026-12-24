/* Las cintas viajan en MP4, como cualquier video: las arma herramientas/empaca.py y se abren en cualquier reproductor. Se ven en gris porque
   el color se les pone en la página. Aquí se bajan y se abren, sin copiarlas. */

const DOS = new TextDecoder()

/** A cuánto está bajando la red de verdad, medido con lo que ya llegó. */
export const red = {
  bytes: 0,
  ms: 0,
  /** En bytes por segundo. Cero si todavía no se sabe. */
  get va() {
    return this.bytes > 60000 && this.ms > 30 ? (this.bytes / this.ms) * 1000 : 0
  },
}

/** Abre un MP4 de una sola pista: qué trae y dónde está cada cuadro. Los trozos van en el orden en que se leen; `cuadro` dice cuál es cada uno. */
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
  const { stsd, stsz, stsc, stco, stss, stts, ctts } = cajas(...stbl)
  const lista = (c, ancho, sale) => Array.from({ length: v.getUint32(c[0] + 4) }, (_, i) => sale(c[0] + 8 + i * ancho))
  // cómo viene: adentro de stsd está el video, y adentro del video los datos para configurar al lector
  const video = stsd[0] + 8
  const avcC = cajas(video + 86, video + v.getUint32(video)).avcC
  if (!avcC) throw new Error('La cinta no viene en H.264')
  const [p, a] = avcC
  const hex = (q) => v.getUint8(q).toString(16).padStart(2, '0')
  const codec = `avc1.${hex(p + 1)}${hex(p + 2)}${hex(p + 3)}`
  const description = new Uint8Array(buf, p, a - p)
  // cuánto pesa cada cuadro y en qué pedazo del archivo va
  const n = v.getUint32(stsz[0] + 8)
  const parejo = v.getUint32(stsz[0] + 4)
  const pesos = Array.from({ length: n }, (_, i) => parejo || v.getUint32(stsz[0] + 12 + i * 4))
  const llaves = new Set(stss ? lista(stss, 4, (q) => v.getUint32(q) - 1) : [0])
  const grupos = lista(stsc, 12, (q) => [v.getUint32(q) - 1, v.getUint32(q + 4)])
  // cuándo se ve cada uno: hay cuadros que se leen después del que sigue
  const dura = stts ? v.getUint32(stts[0] + 12) : 1
  const corre = []
  if (ctts) for (const [veces, d] of lista(ctts, 8, (q) => [v.getUint32(q), v.getInt32(q + 4)])) for (let k = 0; k < veces; k++) corre.push(d)
  const antes = corre.length ? Math.min(...corre.map((d, i) => i * dura + d)) : 0
  const trozos = []
  lista(stco, 4, (q) => v.getUint32(q)).forEach((de, k) => {
    let caben = 0
    for (const [desde, c] of grupos) if (desde <= k) caben = c
    for (let q = 0; q < caben && trozos.length < n; q++) {
      const i = trozos.length
      trozos.push({ data: new Uint8Array(buf, de, pesos[i]), fin: de + pesos[i], llave: llaves.has(i), cuadro: corre.length ? Math.round((i * dura + corre[i] - antes) / dura) : i })
      de += pesos[i]
    }
  })
  // lo de más (dónde va, a qué velocidad, de qué color) viene en el comentario
  let mas = {}
  const m = new Uint8Array(buf, moov[0], moov[1] - moov[0])
  let c = -1
  for (let i = 0; i < m.length - 4 && c < 0; i++) if (m[i] === 0xa9 && m[i + 1] === 0x63 && m[i + 2] === 0x6d && m[i + 3] === 0x74) c = i
  if (c > 0) mas = JSON.parse(DOS.decode(m.subarray(c + 20, c + 4 + v.getUint32(moov[0] + c + 4))))
  return { codec, description, ancho: v.getUint16(video + 32), altura: v.getUint16(video + 34), n, trozos, ...mas }
}

/** ¿De este cuadro no depende nadie? Entonces se puede brincar sin que se rompa nada. Lo dice él mismo en su primer byte. */
export function sobra(t) {
  if (t.llave) return false
  const b = t.data
  for (let p = 0; p + 5 <= b.length; ) {
    const tipo = b[p + 4] & 31
    if (tipo === 1 || tipo === 5) return !((b[p + 4] >> 5) & 3)
    p += 4 + ((b[p] << 24) | (b[p + 1] << 16) | (b[p + 2] << 8) | b[p + 3])
  }
  return false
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

/** Baja una cinta y la entrega en cuanto se sabe qué trae: sus cuadros se van leyendo mientras llega lo demás.
    `van`: cuántos bytes hay ya de `total`. `llego(trozo)`: si ese ya está entero. `entera`: cuando acabó de bajar. `alLlegar`: se llama cada que llega algo. */
export async function baja(url, op) {
  const r = await fetch(url, op)
  if (!r.ok) throw new Error(`${url} ${r.status}`)
  const arma = (buf, entera, van, total) => Object.assign(lee(buf), { buf, total, van, entera, llego(t) { return t.fin <= this.van }, get completa() { return this.van >= this.total } })
  const lector = r.body?.getReader?.()
  if (!lector) {
    const buf = await r.arrayBuffer()
    return arma(buf, Promise.resolve(), buf.byteLength, buf.byteLength)
  }
  let b = new Uint8Array(1 << 17)
  let n = 0
  let total = 0
  let hora = 0
  let f = null
  const mas = async () => {
    const { done, value } = await lector.read()
    const ya = performance.now()
    if (done) {
      if (!total || n < total) throw new Error('La cinta llegó cortada')
      return false
    }
    // el primer pedazo no cuenta: ahí se mide cuánto tardó en contestar, no a cuánto baja
    if (hora) {
      red.bytes += value.length
      red.ms += ya - hora
    }
    hora = ya
    if (!total && n + value.length > b.length) {
      const q = new Uint8Array(Math.max(n + value.length, b.length * 2))
      q.set(b)
      b = q
    }
    b.set(total ? value.subarray(0, b.length - n) : value, n) // ya que se sabe cuánto mide hay lugar para todo, y los trozos apuntan ahí: no se mueve
    n += value.length
    if (f) f.van = Math.min(n, total)
    return true
  }
  while (!(total = cuantoMide(b, n))) if (!(await mas())) throw new Error('No es una cinta')
  if (b.length !== total) {
    const q = new Uint8Array(Math.max(total, n))
    q.set(b.subarray(0, n))
    b = q
  }
  f = arma(b.buffer, null, Math.min(n, total), total)
  f.entera = (async () => {
    while (await mas()) f.alLlegar?.()
    f.van = total
    f.alLlegar?.()
  })()
  f.entera.catch(() => {})
  return f
}
