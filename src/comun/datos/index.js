/* Una sola puerta a los datos: la nube, o este navegador en el modo de ejemplo */
import { EJEMPLO } from '../config.js'

const quien = EJEMPLO ? import('./local.js') : import('./nube.js')
export const datos = new Proxy({}, { get: (_, k) => async (...a) => (await quien).pagina[k](...a) })
export { EJEMPLO }
