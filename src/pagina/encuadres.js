/* Dónde está cada cosa adentro de la foto del cuaderno
   La cámara es la misma con que se rindieron las hojas (blender/cuaderno.py), así que lo que se dibuja encima cae justo en su lugar:
   la línea en la hoja, y la lámpara de verdad sobre su base. Todo en milímetros, con el cero en el piso, debajo del foco. */
import { app } from './app.js'
import { ancha } from './util.js'

const CAMARA = {
  alta: { de: [0, 6, 15.32], a: [0, 1.42, -0.73], lente: 60, sube: 0, foto: 0.5 },
  ancha: { de: [0, 5.6, 14.72], a: [0, 1.95, -1.08], lente: 39.5, sube: -0.012, foto: 16 / 9, escala: 1.22 }, // en compu la lámpara va más grande que el papel
}
const mm = 0.01
/** De milímetros a pixeles de la pantalla. */
export function proyecta(x, y, z = 0, s = app.cuaderno.sitio, lado = app.cuaderno.lado) {
  const c = CAMARA[lado]
  const [, dy, dz] = c.a.map((v, i) => v - c.de[i])
  const n = Math.hypot(dy, dz)
  const [ay, az] = [dy / n, dz / n] // hacia dónde mira; no gira a los lados
  const e = mm * (c.escala || 1)
  const [px, py, pz] = [x * e - c.de[0], y * e - c.de[1], z * e - c.de[2]]
  const lejos = py * ay + pz * az
  const arriba = py * -az + pz * ay
  const k = (c.lente / 36) * Math.max(s.w, s.h)
  return [s.x + s.w / 2 + (px / lejos) * k, s.y + s.h / 2 - (arriba / lejos) * k + c.sube * Math.max(s.w, s.h)]
}
/** De un pixel a [distancia al eje, altura], en el plano donde está la lámpara. */
export function aMundo(px, py, s = app.cuaderno.sitio, lado = app.cuaderno.lado) {
  const c = CAMARA[lado]
  const [, dy, dz] = c.a.map((v, i) => v - c.de[i])
  const n = Math.hypot(dy, dz)
  const [ay, az] = [dy / n, dz / n]
  const k = (c.lente / 36) * Math.max(s.w, s.h)
  const u = (px - s.x - s.w / 2) / k
  const v = -(py - s.y - s.h / 2 - c.sube * Math.max(s.w, s.h)) / k
  const [vx, vy, vz] = [u, ay + v * -az, az + v * ay]
  const t = -c.de[2] / vz
  const e = mm * (c.escala || 1)
  return [(c.de[0] + vx * t) / e, (c.de[1] + vy * t) / e]
}

/** Para las cámaras de antes, que siguen en «En tu cuarto», en el buró y en el gato. */
export const ENCUADRE = {
  gato: () => (ancha() ? { x: 0.1, y: 0, zoom: 1 } : { x: 0, y: 0.05, zoom: 1 }),
  buro: () => ({ x: 0, y: 0, zoom: innerWidth < innerHeight ? 1.2 : 1.05 }),
}
