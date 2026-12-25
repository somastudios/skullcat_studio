/* Los pedidos que se hicieron desde este celular. Aquí solo se guarda el folio y su liga; cómo van se le pregunta al estudio cada vez. */
import { datos } from '../comun/datos/index.js'
import { memoria } from './util.js'

const lista = () => (memoria.lee('pedidos', []) || []).filter((x) => x?.token)
export const recuerda = ({ folio, token }) => memoria.pon('pedidos', [{ folio, token }, ...lista().filter((x) => x.token !== token)].slice(0, 12))
export const olvida = (token) => memoria.pon('pedidos', lista().filter((x) => x.token !== token))
export const hayPedidos = () => lista().length > 0

const PASO = { nuevo: 0.06, pagado: 0.2, en_cola: 0.28, imprimiendo: 0.35, acabados: 0.75, listo: 0.9, en_camino: 0.94, entregado: 1, cancelado: 0 }
/** Cómo va, en pocas palabras. `cuanto`: de 0 a 1. */
export function comoVa(p) {
  const una = p.partidas.reduce((s, x) => s + x.cantidad, 0) === 1
  const [capas, capa] = p.partidas.reduce(([a, b], x) => [a + (+x.capas || 0), b + (+x.capa || 0)], [0, 0])
  const impreso = capas ? Math.min(0.99, capa / capas) : 0
  const dice = {
    nuevo: p.en_revision ? 'Estamos revisando tu pago' : p.forma === 'efectivo' ? `${una ? 'Apartada, la pagas' : 'Apartadas, las pagas'} al pasar` : `Falta ${una ? 'pagarla' : 'pagarlas'}`,
    pagado: 'En la cola de la impresora',
    en_cola: 'En la cola de la impresora',
    imprimiendo: `Imprimiéndose, va en el ${Math.round(impreso * 100)} %`,
    acabados: `Ya se ${una ? 'imprimió, la estamos' : 'imprimieron, las estamos'} armando`,
    listo: p.entrega === 'envio' ? 'Lista, sale en el siguiente envío' : `Lista, pasa por ${una ? 'ella' : 'ellas'}`,
    en_camino: 'Va en camino',
    entregado: una ? 'Ya es tuya' : 'Ya son tuyas',
    cancelado: 'Se canceló',
  }[p.estado]
  const vieja = p.entregado_en && Date.now() - new Date(p.entregado_en) > 5 * 864e5
  return {
    dice, cuanto: p.estado === 'imprimiendo' ? 0.35 + 0.4 * impreso : PASO[p.estado] ?? 0,
    vivo: p.estado !== 'cancelado' && !vieja,
    corto: p.estado === 'imprimiendo' ? `${Math.round(impreso * 100)}%` : ['listo', 'entregado'].includes(p.estado) ? '✓' : '•••',
  }
}
/** Todos, con cómo van. Los que ya no existen se olvidan. */
export async function traePedidos(cuantos = 6) {
  const l = await Promise.all(lista().slice(0, cuantos).map(async (x) => {
    try {
      const p = await datos.sigue(x.token)
      if (!p) return void olvida(x.token)
      return { ...x, p, va: comoVa(p) }
    } catch {
      return { ...x, p: null, va: { dice: 'No se pudo preguntar cómo va', cuanto: 0, vivo: true, corto: '•••' } }
    }
  }))
  return l.filter(Boolean)
}
