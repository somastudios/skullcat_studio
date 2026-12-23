/* El camino de un pedido, en un solo lugar para el panel y el modo de ejemplo.
   La base de datos tiene el suyo y es la que manda: supabase/migrations/…_base.sql */
export const ESTADOS = {
  nuevo: { nombre: 'Nuevo', dice: 'Falta que lo paguen', sigue: ['pagado', 'en_cola', 'cancelado'] },
  pagado: { nombre: 'Por revisar', dice: 'Revisa el dibujo y mándalo a la cola', sigue: ['en_cola', 'listo', 'cancelado'] },
  en_cola: { nombre: 'En cola', dice: 'Espera su turno en la impresora', sigue: ['imprimiendo', 'acabados', 'listo', 'cancelado'] },
  imprimiendo: { nombre: 'Imprimiendo', dice: 'Va capa por capa', sigue: ['acabados', 'en_cola', 'cancelado'] },
  acabados: { nombre: 'Acabados', dice: 'Armar, poner foco, sellar la lámina', sigue: ['listo', 'imprimiendo', 'en_cola', 'cancelado'] },
  listo: { nombre: 'Lista', dice: 'Avísale y entrégala', sigue: ['en_camino', 'entregado', 'acabados', 'cancelado'] },
  en_camino: { nombre: 'En camino', dice: 'La lleva la paquetería', sigue: ['entregado', 'listo'] },
  entregado: { nombre: 'Entregada', dice: '', sigue: [] },
  cancelado: { nombre: 'Cancelado', dice: '', sigue: [] },
}
export const ABIERTOS = ['nuevo', 'pagado', 'en_cola', 'imprimiendo', 'acabados', 'listo', 'en_camino']
export const puede = (de, a) => ESTADOS[de]?.sigue.includes(a)
export const pagado = (p) => p.pagos.filter((g) => g.estado === 'aprobado').reduce((s, g) => s + g.centavos, 0)
export const debe = (p) => Math.max(0, p.total_centavos - pagado(p))
export const piezasDe = (p) => p.partidas.flatMap((x) => (x.piezas || []).map((z) => ({ ...z, partida: x })))
export const vivas = (p) => piezasDe(p).filter((z) => ['en_cola', 'imprimiendo', 'lista'].includes(z.estado))

/** El 1 de la semana, en hora de Ciudad de México. */
export function inicioSemana(t = new Date()) {
  const l = new Date(t.toLocaleString('en-US', { timeZone: 'America/Mexico_City' }))
  const dia = (l.getDay() + 6) % 7
  l.setHours(0, 0, 0, 0)
  l.setDate(l.getDate() - dia)
  return l
}
