/* Las letras pintadas en la pared, atrás de la lámpara: el «0» de un lado y el «1» del otro.
   Se dibujan una vez con la letra de la página y se guardan como distancia a la orilla, en una sola imagen chica. Con eso se ven
   nítidas del tamaño que sea, y la orilla se puede despintar o quedar con brisa, como en un esténcil de verdad. */
import { DataTexture, LinearFilter, RedFormat, UnsignedByteType } from 'three'

export const COLS = 8
export const FILAS = 2
const W = 96 // cada celda
const H = 128
const FINO = 2 // se dibuja al doble y se guarda a la mitad
const ALCANCE = 15 // pixeles de la celda que hay de lo más adentro a lo más afuera

/** Distancia a la orilla, exacta (Felzenszwalb): primero por renglones y luego por columnas. */
function distancia(dentro, w, h) {
  const lejos = 1e9
  const d = Float64Array.from(dentro, (v) => (v ? 0 : lejos))
  const f = new Float64Array(Math.max(w, h))
  const v = new Int32Array(f.length)
  const z = new Float64Array(f.length + 1)
  const linea = (n, lee, pon) => {
    for (let q = 0; q < n; q++) f[q] = lee(q)
    let k = 0
    v[0] = 0
    z[0] = -lejos
    z[1] = lejos
    for (let q = 1; q < n; q++) {
      let s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k])
      while (s <= z[k]) {
        k--
        s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k])
      }
      k++
      v[k] = q
      z[k] = s
      z[k + 1] = lejos
    }
    k = 0
    for (let q = 0; q < n; q++) {
      while (z[k + 1] < q) k++
      pon(q, (q - v[k]) ** 2 + f[v[k]])
    }
  }
  for (let y = 0; y < h; y++) linea(w, (q) => d[y * w + q], (q, r) => (d[y * w + q] = r))
  for (let x = 0; x < w; x++) linea(h, (q) => d[q * w + x], (q, r) => (d[q * w + x] = r))
  return d.map(Math.sqrt)
}

export function hazRotulos() {
  const datos = new Uint8Array(W * COLS * H * FILAS)
  const textura = new DataTexture(datos, W * COLS, H * FILAS, RedFormat, UnsignedByteType)
  textura.minFilter = textura.magFilter = LinearFilter
  textura.unpackAlignment = 1
  textura.needsUpdate = true
  const celdas = new Map()
  let siguiente = 0
  let cx = null
  return {
    textura,
    /** El número de celda de un pedazo de letrero. −1 si no lleva nada. */
    celda(texto) {
      if (!texto) return -1
      if (celdas.has(texto)) return celdas.get(texto)
      const [w, h] = [W * FINO, H * FINO]
      cx ||= Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true })
      cx.fillStyle = '#000'
      cx.fillRect(0, 0, w, h)
      cx.fillStyle = '#fff'
      cx.textAlign = 'left'
      cx.textBaseline = 'alphabetic'
      cx.font = "700 200px Esténcil, Stencil, Georgia, serif"
      const m = cx.measureText(texto)
      const [izq, der, arr, aba] = [m.actualBoundingBoxLeft, m.actualBoundingBoxRight, m.actualBoundingBoxAscent, m.actualBoundingBoxDescent]
      const aire = ALCANCE * FINO * 0.62
      // el número llena su celda a lo alto; si son varias letras, se aprietan a lo ancho sin perder el alto
      const sy = (h - aire * 2) / (arr + aba)
      const sx = Math.min(sy, (w - aire * 2) / (izq + der))
      const s2 = Math.min(sy, sx * 1.7)
      cx.save()
      cx.translate(w / 2 - ((der - izq) / 2) * sx, h / 2 + ((arr - aba) / 2) * s2)
      cx.scale(sx, s2)
      cx.fillText(texto, 0, 0)
      cx.restore()
      const px = cx.getImageData(0, 0, w, h).data
      const dentro = new Uint8Array(w * h)
      for (let i = 0; i < dentro.length; i++) dentro[i] = px[i * 4] > 127 ? 1 : 0
      const afuera = distancia(dentro, w, h)
      const adentro = distancia(dentro.map((v) => 1 - v), w, h)
      const cual = siguiente++ % (COLS * FILAS)
      const ox = (cual % COLS) * W
      const oy = Math.floor(cual / COLS) * H
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          let s = 0
          for (let b = 0; b < FINO; b++) for (let a = 0; a < FINO; a++) {
            const k = (y * FINO + b) * w + x * FINO + a
            s += adentro[k] - afuera[k]
          }
          // el renglón 0 de la textura es el de abajo
          datos[(oy + H - 1 - y) * W * COLS + ox + x] = Math.max(0, Math.min(255, 127.5 + (s / FINO ** 3 / ALCANCE) * 127.5))
        }
      for (const [t, c] of celdas) if (c === cual) celdas.delete(t)
      celdas.set(texto, cual)
      textura.needsUpdate = true
      return cual
    },
  }
}

/** Qué va de cada lado. «MOD 01» → 0 y 1. Un nombre sin número se parte a la mitad: «HOY» → H y Y, con la lámpara de O. */
export function mitades(nombre) {
  const t = String(nombre || '').trim().toUpperCase()
  const n = /(\d+)\s*$/.exec(t)?.[1]
  if (n) {
    const q = n.padStart(2, '0')
    return [q.slice(0, Math.ceil(q.length / 2)), q.slice(Math.ceil(q.length / 2))]
  }
  const p = t.split(/\s+/).pop().slice(0, 8)
  if (p.length === 3 && p[1] === 'O') return [p[0], p[2]]
  return [p.slice(0, Math.ceil(p.length / 2)), p.slice(Math.ceil(p.length / 2))]
}
