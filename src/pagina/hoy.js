/* La de hoy: la lámpara que el taller inventa cada día. A la medianoche se vuelve la que sigue. */
import * as L from '../../motor/index.js'

const activos = (t) => t.colores.filter((c) => c.activo).map((c) => c.id)
/** La lámpara de hoy, con los colores que haya. */
export const laDeHoy = (t) => L.laDe(L.fechaDe(), activos(t))
export const nombreDeHoy = () => `La del ${L.diaDe(L.fechaDe())}`
