/* De dónde llegó esta visita y hasta dónde llegó. Se cuenta, no se sigue a nadie: sale una palabra («instagram») y un paso
   («dibuja»), sin nombre, sin número y sin cookies. Con eso el estudio sabe qué café, qué letrero o qué historia sí vende. */
import { datos } from '../comun/datos/index.js'
import { puerta } from '../comun/puerta.js'
import { manual, memoria, pide } from './util.js'

const MES = 30 * 864e5
/** Quien vio el letrero hoy y regresa mañana sigue contando para el letrero, hasta por un mes. */
export const llego = (() => {
  const de = puerta(pide, document.referrer, navigator.userAgent, location.hostname)
  if (de) {
    memoria.pon('llego', { de, cuando: Date.now() })
    return de
  }
  const antes = memoria.lee('llego')
  return antes?.de && Date.now() - antes.cuando < MES ? antes.de : 'directo'
})()
// la dirección queda limpia: si alguien la copia y la manda, no se lleva la marca
if (pide.has('de')) {
  const u = new URL(location.href)
  u.searchParams.delete('de')
  history.replaceState(history.state, '', u.href.replace(/=(?=&|$|#)/g, ''))
}

const K = 'sk-pasos'
const dados = new Set()
try {
  JSON.parse(sessionStorage.getItem(K) || '[]').forEach((p) => dados.add(p))
} catch {}
/** Cuenta un paso, una vez por visita. Si falla no pasa nada: es una cuenta, no un pedido. */
export function cuenta(paso) {
  if (manual || dados.has(paso)) return
  dados.add(paso)
  try {
    sessionStorage.setItem(K, JSON.stringify([...dados]))
  } catch {}
  datos.pasa(paso, llego).catch(() => {})
}
