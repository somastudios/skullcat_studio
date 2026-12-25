/* Los archivos de una lámpara: el que va directo a la impresora, y los que se abren en otro programa */
import * as L from '../../motor/index.js'
import { guarda } from './piezas.jsx'

const nombra = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'lampara'
/** En otro hilo si se puede. Hay lugares donde el navegador no deja abrir uno: entonces aquí mismo. */
function aparte(x) {
  return new Promise((bien, mal) => {
    const aqui = () => import('./escribe.js').then((m) => bien(m.escribe(x))).catch(mal)
    let w
    try {
      w = new Worker(new URL('./escribe.js', import.meta.url), { type: 'module' })
    } catch {
      return aqui()
    }
    w.onmessage = ({ data }) => (w.terminate(), data.mal ? mal(new Error(data.mal)) : bien(data.bien))
    w.onerror = () => (w.terminate(), aqui())
    w.postMessage(x)
  })
}
/** `que`: impresora, stl, 3mf o todo. `pieza`: 'Pantalla' o 'Base'. */
export async function baja(que, { codigo, titulo, folio = '', pieza = 'Pantalla', material = 'PETG', extra = '' }) {
  const d = L.descifra(codigo)
  const base = [folio, nombra(titulo)].filter(Boolean).join('-')
  const esBase = /^Base/.test(pieza)
  if (que === 'impresora') {
    const g = await aparte({ codigo, pieza, material, titulo, colores: L.COLORES.map((c, numero) => ({ ...c, numero })) })
    if (!g) throw new Error('Esta sale en varias piezas. Baja los STL y ábrelos en ElegooSlicer.')
    return guarda(`${base}-${esBase ? 'base' : 'pantalla'}.gcode`, g.archivo)
  }
  const A = await import('../../motor/archivos.js')
  if (que === 'stl') {
    if (esBase) return guarda(`${base}-base.stl`, A.stl(A.base(d)))
    const P = A.piezas(d)
    if (P.length === 1 && P[0].partes.length === 1) return guarda(`${base}-pantalla.stl`, A.stl(P[0].partes[0].malla))
    // de varios colores o en varias piezas: cada una en su archivo, juntas en un zip
    return guarda(`${base}-stl.zip`, A.zip(P.flatMap((p) => p.partes.map((q, i) => ({ nombre: `${p.nombre}${p.partes.length > 1 ? `-${i + 1}` : ''}-${q.color}.stl`, datos: A.stl(q.malla) })))), 'application/zip')
  }
  if (que === '3mf') return guarda(`${base}.3mf`, A.tresMF(d, { nombre: titulo }), 'model/3mf')
  return guarda(`${base}.zip`, A.paquete(d, { nombre: titulo, folio, extra }), 'application/zip')
}
