/* La de hoy: el taller inventa una lámpara cada día. Es la misma para todos y mañana ya es otra.
   Sale de la fecha, así que no hay que guardarla en ningún lado: el servidor puede volver a hacer la de cualquier día. */
import { silueta } from './lampara.js'
import { planea, resuelve } from './plan.js'
import { inventa } from './trazo.js'

/** El día en Ciudad Guzmán, como 2026-12-24. */
export const fechaDe = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit' }).format(t)

/** Qué tan buena es: que la silueta tenga chiste, que salga en pocas piezas y que no tarde todo el día. */
function gracia(d) {
  const c = silueta(d, 60)
  let baila = 0
  let max = 0
  let min = Infinity
  for (let i = 1; i <= 60; i++) {
    baila += Math.abs(c.r[i] - c.r[i - 1])
    max = Math.max(max, c.r[i])
    min = Math.min(min, c.r[i])
  }
  const p = planea(d)
  const alto = c.y1 - c.y0
  const esbelta = 1 - Math.min(1, Math.abs(alto / (max * 2) - 1.25)) // ni palo ni plato
  return Math.min(1.4, baila / max) * 0.6 + (max - min) / max + esbelta * 0.8 + (d.colores.length > 1 ? 0.2 : 0) + (d.lados ? 0.15 : 0) - (p.piezas.length - 1) * 0.45 - Math.max(0, p.horas - 5) * 0.25
}

const guardadas = new Map()
/** La lámpara de un día («2026-12-24»). Entre ocho que se le ocurren, se queda con la mejor. */
export function laDe(fecha = fechaDe(), colores = null) {
  const k = fecha + (colores ? [...colores].sort() : '')
  if (guardadas.has(k)) return guardadas.get(k)
  const n = +fecha.replace(/-/g, '')
  let mejor = null
  let g = -Infinity
  for (let i = 0; i < 8; i++) {
    let d = inventa(n * 13 + i)
    if (colores && d.colores.some((c) => !colores.includes(c))) d = { ...d, colores: d.colores.map((c, j) => (colores.includes(c) ? c : colores[(n + i + j) % colores.length])) }
    d = resuelve(d)
    const v = gracia(d)
    if (v > g) (g = v), (mejor = d)
  }
  guardadas.set(k, mejor)
  return mejor
}
/** «24 de diciembre» */
export const diaDe = (fecha) => new Date(fecha + 'T12:00:00Z').toLocaleDateString('es-MX', { day: 'numeric', month: 'long', timeZone: 'UTC' })
