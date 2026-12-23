/* La computadora del estudio pregunta qué sigue y cuenta cómo va. Siempre llama ella: nada entra al taller desde afuera. */
import { atiende, Aviso, rpc } from '../_comun/base.ts'

const clave = (req: Request) => {
  const k = req.headers.get('x-puente') || ''
  if (!/^puente_[0-9a-f]{64}$/.test(k)) throw new Aviso('Ese puente no está dado de alta', 401)
  return k
}
const suya = (f: () => Promise<unknown>) => f().catch((e) => { throw /42501/.test(e.message) ? new Aviso('Ese puente no está dado de alta', 401) : e })
const n = (v: unknown) => (Number.isFinite(+(v as number)) && v !== null && v !== undefined ? Math.max(0, Math.round(+(v as number))) : null)

atiende({
  late: (x, req) => suya(() => rpc('puente_late', { p_clave: clave(req), p_estado: x.estado && typeof x.estado === 'object' ? x.estado : {} })),
  cuenta: (x, req) => suya(() => rpc('puente_cuenta', { p_clave: clave(req), p_orden: n(x.orden), p_estado: ['tomada', 'imprimiendo', 'terminada', 'error', 'cancelada'].includes(x.estado) ? x.estado : 'imprimiendo', p_capa: n(x.capa), p_capas: n(x.capas), p_dice: String(x.dice || '').slice(0, 300) })),
}, 8000)
