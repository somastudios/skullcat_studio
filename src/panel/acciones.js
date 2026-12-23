/* Lo que se hace desde varias pantallas, con su pregunta antes cuando hace falta */
import { datos } from '../comun/datos/panel.js'
import { sitio, useMesa } from './App.jsx'
import { mensaje } from './logica.js'

export function useAcciones() {
  const { b, haz, pregunta, ve } = useMesa()
  /** El rollo del color que pide una pieza: primero el que ya está puesto y alcanza. */
  const rolloPara = (z) => b.rollos.filter((r) => r.activo && z.colores.includes(r.color_id) && r.quedan >= z.gramos).sort((x, y) => !!y.ranura - !!x.ranura || x.quedan - y.quedan)[0]
  const A = {
    rolloPara,
    pasa: (p, estado) => haz(() => datos.pasaA(p.id, estado), { en_cola: `${p.folio} ya está en la cola.`, listo: `${p.folio} quedó lista.`, entregado: `${p.folio}, entregada.`, en_camino: `${p.folio} va en camino.` }[estado]),
    cancela: (p) => pregunta({ titulo: `¿Cancelar ${p.folio}?`, dice: 'Sus piezas salen de la cola y lo que era del estante regresa. Si ya pagó, la devolución se hace aparte.', campo: '¿Por qué?', opciones: ['Se arrepintió', 'No contestó', 'No se puede imprimir'], boton: 'Cancelar pedido', peligro: true, si: (t) => haz(() => datos.pasaA(p.id, 'cancelado', t), `${p.folio} se canceló.`) }),
    empieza(z) {
      const r = rolloPara(z)
      const puente = b.puentes?.find((x) => x.visto_en && Date.now() - new Date(x.visto_en) < 12e4)
      const color = z.colores[0] !== 'base'
      pregunta({
        titulo: '¿La cama está limpia?',
        dice: `${z.nombre} de ${z.partida.nombre}. ${color ? (r ? `Usa el rollo ${b.colores.find((c) => c.id === r.color_id)?.nombre.toLowerCase()}${r.ranura ? ` de la ranura ${r.ranura}` : ', hay que ponerlo'}, le quedan ${Math.round(r.quedan)} g.` : 'Ningún rollo alcanza, no se va a descontar filamento.') : 'La base va en negro.'} ${puente ? 'La mando directo a la impresora.' : 'Mándala tú a la impresora y aquí llevamos la cuenta.'}`,
        boton: puente ? 'Sí, imprímela' : 'Sí, ya empezó',
        si: () => haz(() => (puente ? datos.imprime(z.id, r?.id || null) : datos.empieza(z.id, r?.id || null)), `${z.partida.nombre} se está imprimiendo.`),
      })
    },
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
