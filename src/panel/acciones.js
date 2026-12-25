/* Lo que se hace desde varias pantallas, con su pregunta antes cuando hace falta */
import { datos } from '../comun/datos/panel.js'
import { sitio, useMesa } from './App.jsx'
import { mensaje } from './logica.js'

export function useAcciones() {
  const { b, haz, pregunta, ve, imprime } = useMesa()
  const A = {
    pasa: (p, estado) => haz(() => datos.pasaA(p.id, estado), { en_cola: `${p.folio} ya está en la cola.`, listo: `${p.folio} quedó lista.`, entregado: `${p.folio}, entregada.`, en_camino: `${p.folio} va en camino.` }[estado]),
    cancela: (p) => pregunta({ titulo: `¿Cancelar ${p.folio}?`, dice: 'Sus piezas salen de la cola y lo que era del estante regresa. Si ya pagó, la devolución se hace aparte.', campo: '¿Por qué?', opciones: ['Se arrepintió', 'No contestó', 'No se puede imprimir'], boton: 'Cancelar pedido', peligro: true, si: (t) => haz(() => datos.pasaA(p.id, 'cancelado', t), `${p.folio} se canceló.`) }),
    /** Abre la hoja de impresión. El que arranca es el botón de adentro. */
    empieza: (z) => imprime({ pieza: z }),
    termina: (z) => haz(() => datos.termina(z.id), `${z.nombre} de ${z.partida.nombre}, lista.`),
    falla: (z) => pregunta({ titulo: 'Se echó a perder', dice: 'Lo apuntamos y formamos otra igual en la cola.', campo: '¿Cuántos gramos se tiraron?', inicial: String(Math.round(z.gramos * (z.capas ? z.capa / z.capas : 0.5))), modo: 'numeric', unidad: 'g', boton: 'Formar otra', si: (t) => haz(() => datos.falla(z.id, parseFloat(t) || 0, 'Falló la impresión'), 'Ya está otra vez en la cola.') }),
    guia: (p) => pregunta({ titulo: 'Sale por paquetería', dice: `Para ${p.regalo?.para || p.cliente.nombre}, en ${p.direccion?.ciudad || ''}.`, campo: 'Número de guía', boton: 'Ya salió', si: async (t) => {
      if ((await haz(() => datos.anotaPedido(p.id, { guia: t.trim() || null, paqueteria: p.paqueteria || 'la paquetería' }))) === false) return false
      return A.pasa(p, 'en_camino')
    } }),
    manda(p, tipo) {
      const m = mensaje(b, tipo, p, sitio)
      window.open(m.liga, '_blank', 'noopener')
      return haz(() => datos.mensaje({ cliente_id: p.cliente_id, pedido_id: p.id, tipo, texto: m.texto }), 'Apuntado: ya le escribiste.')
    },
    abre: (p) => ve('pedidos', p.id),
  }
  return A
}
