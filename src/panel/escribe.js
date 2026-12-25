/* Escribe el archivo de la impresora aparte, para que la pantalla no se trabe: son medio millón de renglones */
import * as L from '../../motor/index.js'

export function escribe({ codigo, pieza, material, titulo, colores }) {
  L.agregaColores(colores)
  const g = L.gcode(L.descifra(codigo), pieza, { material, titulo })
  return g && { archivo: new Blob([g.texto], { type: 'text/x-gcode' }), capas: g.capas }
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = (e) => {
  try {
    self.postMessage({ bien: escribe(e.data) })
  } catch (x) {
    self.postMessage({ mal: x.message })
  }
}
