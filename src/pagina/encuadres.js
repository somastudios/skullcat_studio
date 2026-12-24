/* Dónde está cada cosa adentro de la foto del cuaderno
   Todo en milímetros, con el cero en el piso, debajo del foco. */
import { CAMARA, enFoto } from '../cuaderno/camara.js'
import { app } from './app.js'
import { ancha } from './util.js'

const mm = 0.01
/** De milímetros a pixeles de la pantalla. */
export function proyecta(x, y, z = 0, s = app.cuaderno.sitio, lado = app.cuaderno.lado) {
  const e = mm * CAMARA[lado].escala
  const [fx, fy] = enFoto(lado, x * e, y * e, z * e)
  return [s.x + fx * s.w, s.y + fy * s.h]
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
