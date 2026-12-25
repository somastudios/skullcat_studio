/* Una sola puerta a los datos: la nube, o este navegador en el modo de ejemplo */
import { EJEMPLO, SHOPIFY } from '../config.js'

const quien = EJEMPLO ? import('./local.js') : import('./nube.js')
const tienda = async (t) => (await import('./shopify.js')).conPrecios(t)
export const datos = new Proxy({}, { get: (_, k) => async (...a) => {
  const r = await (await quien).pagina[k](...a)
  return SHOPIFY && k === 'tienda' ? tienda(r) : r
} })
export { EJEMPLO }
