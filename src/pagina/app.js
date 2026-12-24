/* Lo que comparten todas las partes de la página */
import * as L from '../../motor/index.js'
import { memoria } from './util.js'

export const app = {
  escena: null,
  ciudad: null,
  cadena: null,
  tienda: null,
  modelos: [],
  elegido: {}, // color de cada modelo
  mio: null, // la lámpara que se está haciendo
  nombre: '',
  padre: null, // de cuál del gato salió
  autores: '', // si la hicieron entre dos
  dibujada: false, // ¿la de la portada ya salió de una línea?
  apagado: false, // la persona jaló la cadena
  deDia: false, // y ya entró el sol
  aqui: 'portada',
  ocupada: false, // hay una animación que no se interrumpe con el scroll
  modo: 'normal', // normal, regalo, arriba, cuarto, buro
  avisos: {},
}
/** Quién quiere enterarse de qué. */
export const oye = (que, f) => (app.avisos[que] ||= []).push(f)
export const di = (que, dato) => (app.avisos[que] || []).forEach((f) => f(dato))

/** Cambia la lámpara que se está haciendo y avisa. */
export function cambiaMia(d, op = {}) {
  app.mio = d
  if (!op.callado) di('mio', op)
  memoria.pon('mia', { d, n: app.nombre })
}
export const modeloDe = (id) => app.modelos.find((m) => m.id === id)
const disenos = new Map()
/** El diseño de un modelo en su color elegido. Siempre el mismo objeto, para que la escena no lo calcule dos veces. */
export function disenoDe(id, color = app.elegido[id]) {
  const m = modeloDe(id)
  if (!m?.diseno) return null
  if (m.hoy) return m.diseno // esa ya trae sus colores
  const k = `${id}|${color}|${m.codigo}`
  if (!disenos.has(k)) disenos.set(k, L.sanea({ ...m.diseno, colores: [color], cortes: [], mezcla: false }))
  return disenos.get(k)
}
