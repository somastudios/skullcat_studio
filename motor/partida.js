/* Lo que necesita saber el negocio de una lámpara: cuánto pesa, cuánto tarda, cuánto cuesta y en qué piezas sale.
   La misma cuenta para la página, el panel y el servidor. */
import { cuesta, planea } from './plan.js'

export function partida(d, costos) {
  const p = planea(d)
  const min = (s) => Math.round(s / 60)
  return {
    gramos: +(p.gramos + p.base.gramos).toFixed(1),
    minutos: min(p.segundos + p.base.segundos),
    costo: cuesta(p, costos).total,
    piezas: [
      ...p.piezas.map((z, k) => ({ nombre: p.piezas.length > 1 ? `Pieza ${'ABCDEFGH'[k]}` : 'Pantalla', colores: z.colores, gramos: +z.gramos.toFixed(1), minutos: min(z.segundos), capas: z.capas })),
      { nombre: 'Base', colores: ['base'], gramos: +p.base.gramos.toFixed(1), minutos: min(p.base.segundos), capas: Math.round(p.base.alto / 0.2) },
    ],
  }
}
