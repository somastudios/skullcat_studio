/* La computadora del estudio pregunta qué sigue y cuenta cómo va. Siempre llama ella: nada entra al taller desde afuera. */
import { avisa, despues } from '../_comun/avisos.ts'
import { atiende, Aviso, rpc } from '../_comun/base.ts'

const clave = (req: Request) => {
  const k = req.headers.get('x-puente') || ''
  if (!/^puente_[0-9a-f]{64}$/.test(k)) throw new Aviso('Ese puente no está dado de alta', 401)
  return k
}
const suya = (f: () => Promise<unknown>) => f().catch((e) => { throw /42501/.test(e.message) ? new Aviso('Ese puente no está dado de alta', 401) : e })
const n = (v: unknown) => (Number.isFinite(+(v as number)) && v !== null && v !== undefined ? Math.max(0, Math.round(+(v as number))) : null)

/** Que nadie se quede viendo la impresora: el celular dice qué salió y qué sigue. */
async function cuentaQueSalio(orden: number | null, estado: string) {
  const q = await rpc('que_salio', { p_orden: orden })
  if (!q) return
  const pieza = String(q.nombre).replace(/ \(.*/, '').toLowerCase()
  if (estado === 'error') return avisa({ titulo: 'La impresora se detuvo', texto: `${q.titulo}, ${pieza}. ${q.dice}`, liga: '#/cola', cual: 'impresora' })
  return avisa({ titulo: `Ya salió ${pieza} de ${q.titulo}`, texto: q.sigue ? `Sácala, limpia la cama y sigue con ${String(q.sigue).replace(/ \(.*/, '').toLowerCase()}.` : 'Era la última pieza, ya se puede armar.', liga: '#/cola', cual: 'impresora' })
}

atiende({
  late: (x, req) => suya(() => rpc('puente_late', { p_clave: clave(req), p_estado: x.estado && typeof x.estado === 'object' ? x.estado : {} })),
  cuenta: async (x, req) => {
    const bien = await suya(() => rpc('puente_cuenta', { p_clave: clave(req), p_orden: n(x.orden), p_estado: ['tomada', 'imprimiendo', 'terminada', 'error', 'cancelada'].includes(x.estado) ? x.estado : 'imprimiendo', p_capa: n(x.capa), p_capas: n(x.capas), p_dice: String(x.dice || '').slice(0, 300) }))
    if (bien === true && ['terminada', 'error'].includes(x.estado)) await despues(cuentaQueSalio(n(x.orden), x.estado))
    return bien
  },
}, 8000)
