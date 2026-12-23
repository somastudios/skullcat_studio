/* La puerta del panel: la nube con sesión, o el negocio de ejemplo */
import { EJEMPLO } from '../config.js'

export const quien = EJEMPLO ? import('./local.js') : import('./nube-panel.js')
export const datos = new Proxy({}, { get: (_, k) => async (...a) => (await quien).panel[k](...a) })
export { EJEMPLO }
