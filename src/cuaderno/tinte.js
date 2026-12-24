/* El revelado: de tres luces sin color a una foto. Es la misma cuenta que blender/revelado.py: si cambia una, cambia la otra.

   Cada foto trae cuánta luz hay (T) y de quién es: qué parte es de la lámpara misma (u) y qué parte de la luna (v). Lo demás es lo que ella alumbra.
   El color no viene en la foto, se pone aquí. Por eso todo el mundo de papel cambia de color cuando cambias el de la lámpara. */

export const S = 0.28
export const P = 0.8
const PASOS = [0, 0.15, 0.35, 0.6, 0.8, 0.93, 1]

/** Leídas de las fotos del estudio: de qué color se ve cada plástico según cuánta luz le llega. */
export const RAMPAS = {
  naranja: [[4, 1, 1], [48, 7, 2], [126, 26, 2], [212, 60, 7], [250, 106, 18], [255, 158, 52], [255, 228, 156]],
  blanco: [[5, 3, 2], [42, 23, 11], [110, 70, 34], [194, 142, 78], [239, 200, 138], [253, 231, 182], [255, 249, 230]],
  rosa: [[5, 2, 2], [46, 16, 13], [120, 44, 34], [194, 92, 74], [234, 146, 120], [251, 198, 164], [255, 239, 210]],
  purpura: [[4, 2, 4], [36, 12, 28], [96, 34, 66], [160, 72, 108], [210, 122, 146], [241, 180, 172], [255, 233, 194]],
  azul: [[3, 3, 6], [22, 25, 40], [66, 76, 102], [134, 152, 180], [188, 206, 226], [225, 236, 243], [255, 249, 231]],
  gris: [[4, 3, 2], [38, 21, 8], [100, 62, 24], [170, 118, 52], [217, 168, 94], [243, 210, 148], [255, 241, 208]],
  luna: [[1, 2, 6], [8, 13, 33], [22, 37, 78], [54, 84, 142], [106, 142, 198], [172, 201, 237], [236, 245, 255]],
  sello: [[3, 0, 1], [40, 4, 6], [104, 12, 16], [176, 24, 28], [220, 52, 48], [240, 112, 100], [255, 200, 188]],
}

/** De día manda el papel: lo que le da el sol y lo que le da el cielo tienen cada uno su color. */
export const DIA = [[0, 0, 0], [46, 28, 17], [116, 82, 54], [202, 164, 116], [246, 224, 184], [254, 243, 218], [255, 252, 242]]
export const SOMBRA = [[0, 0, 0], [18, 19, 26], [54, 56, 68], [116, 118, 134], [166, 170, 188], [208, 214, 228], [240, 244, 252]]
/** Y a la lámpara apagada se le pone el color de su muestra: es el de su plástico. */
export function plastico(hex) {
  const n = parseInt(hex.slice(1), 16)
  const c = [n >> 16, (n >> 8) & 255, n & 255]
  return [[0, 0], [0.17, 0], [0.42, 0], [0.8, 0], [1.04, 0], [1, 0.38], [1, 0.75]].map(([k, m]) => c.map((v, j) => Math.min(255, v * k * (1 - m) + [255, 250, 240][j] * m)))
}

const aLuz = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)

/** Un color nuevo del estudio no trae fotos: su rampa sale de su tono, con la misma forma que las demás. */
export function rampaDe(hex) {
  const n = parseInt(hex.slice(1), 16)
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => v / 255)
  const m = Math.max(...c, 0.01)
  const puro = c.map((v) => v / m)
  const hondo = puro.map((v) => v ** 1.9)
  const claro = [1, 0.93, 0.74]
  const luces = [0.012, 0.17, 0.46, 0.8, 0.96, 1, 1]
  return PASOS.map((t, i) => {
    const k = Math.min(1, t / 0.6)
    const b = t > 0.6 ? (t - 0.6) / 0.4 : 0
    return puro.map((v, j) => Math.round(255 * luces[i] * ((hondo[j] * (1 - k) + v * k) * (1 - b * 0.85) + claro[j] * b * 0.85)))
  })
}

/** Lo que una lámpara le deja al papel no es su color tal cual: una parte es del foco. Por eso ella se distingue de lo que alumbra. */
export const papelDe = (rampa) => rampa.map((c, i) => c.map((v, j) => Math.round(v * 0.58 + RAMPAS.blanco[i][j] * 0.42)))

/** La rampa como un renglón de 256 colores, ya en luz lineal con raíz para no perder lo oscuro. */
export function renglon(rampa, sale = new Uint8Array(256 * 4), de = 0) {
  for (let x = 0; x < 256; x++) {
    const t = x / 255
    let i = 1
    while (i < PASOS.length - 1 && PASOS[i] < t) i++
    const f = Math.min(1, Math.max(0, (t - PASOS[i - 1]) / (PASOS[i] - PASOS[i - 1])))
    for (let j = 0; j < 3; j++) sale[de + x * 4 + j] = Math.round(255 * Math.sqrt(aLuz((rampa[i - 1][j] + (rampa[i][j] - rampa[i - 1][j]) * f) / 255)))
    sale[de + x * 4 + 3] = 255
  }
  return sale
}

/** Un tono de la rampa en CSS, para que los botones agarren la luz del cuarto. */
export const tono = (rampa, t) => {
  let i = 1
  while (i < PASOS.length - 1 && PASOS[i] < t) i++
  const f = Math.min(1, Math.max(0, (t - PASOS[i - 1]) / (PASOS[i] - PASOS[i - 1])))
  return `rgb(${rampa[i].map((v, j) => Math.round(rampa[i - 1][j] + (v - rampa[i - 1][j]) * f)).join(' ')})`
}
