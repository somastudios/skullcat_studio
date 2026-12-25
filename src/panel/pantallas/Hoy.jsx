/* Hoy: una lista de lo que toca, en orden, cada cosa con su botón */
import * as L from '../../../motor/index.js'
import { piezasDe } from '../../comun/reglas.js'
import { lectura, mensaje, cuentas, semana } from '../logica.js'
import { sitio, useMesa } from '../App.jsx'
import { Boton, Icono, Medidor, Mini, Punto, Vacio, cerca, cuando, dia, dura, hora, pesos } from '../piezas.jsx'
import { Lampara3D } from '../Lampara3D.jsx'
import { useAcciones } from '../acciones.js'

export function Hoy() {
  const m = useMesa()
  const { b, pendientes, cola: C, ve } = m
  const mes = new Date()
  const k = cuentas(b, new Date(mes.getFullYear(), mes.getMonth(), 1))
  const tope = b.ajustes.capacidad?.por_semana
  const S = semana(b).flatMap((p) => p.partidas).filter((x) => !x.de_existencia).reduce((s, x) => s + x.cantidad, 0)
  return (
    <div className="hoy">
      <header className="lectura"><h1>{lectura(b, pendientes, C)}</h1></header>
      <section className="tareas" aria-label="Qué hacer hoy">
        {pendientes.length ? pendientes.map((x, i) => <Tarea key={x.id} x={x} i={i} />) : <Vacio>No hay nada pendiente. Es buen día para sacar la lámpara de la semana.</Vacio>}
      </section>
      <div className="lado">
        <EnMaquina />
        <section className="tarjeta numeros">
          <button type="button" onClick={() => ve('dinero')}><small>Vendido este mes</small><b>{pesos(k.ventas)}</b></button>
          <button type="button" onClick={() => ve('dinero')}><small>Te deja</small><b>{cerca(k.gana)}</b></button>
          <button type="button" onClick={() => ve('dinero')}><small>Por cobrar</small><b>{pesos(k.porCobrar)}</b></button>
          <button type="button" onClick={() => ve('ajustes')}><small>Esta semana</small><b>{tope ? `${S} de ${tope}` : S}</b></button>
        </section>
      </div>
    </div>
  )
}

function EnMaquina() {
  const { cola: C, ve } = useMesa()
  const A = useAcciones()
  const z = C.viva
  if (!z) return (
    <section className="tarjeta maquina libre"><Icono n="impresora" t={44} /><h2>La impresora está libre</h2>
      {C.piezas[0] ? <><p>Sigue {C.piezas[0].nombre.toLowerCase()} de {C.piezas[0].partida.nombre}, {dura(C.piezas[0].minutos)}.</p><Boton tipo="pri" onClick={() => A.empieza(C.piezas[0])}>Imprimir</Boton></> : <p>No hay nada en la cola.</p>}
    </section>
  )
  const fin = new Date(new Date(z.empezo_en).getTime() + z.minutos * 6e4)
  const esBase = z.nombre.startsWith('Base')
  const p = z.capas ? z.capa / z.capas : 0
  return (
    <section className="tarjeta maquina">
      {!esBase && <Lampara3D codigo={z.partida.codigo} avance={Math.max(0.03, p)} noche={false} zoom={1.02} alto={300} />}
      <div className="dentro"><h2>{z.partida.nombre}</h2><p>{z.nombre}, capa {z.capa.toLocaleString('es-MX')} de {z.capas.toLocaleString('es-MX')}.</p><Medidor de={z.capa} total={z.capas || 1} tono="luz" />
        <p>{fin > new Date() ? `Termina a las ${hora(fin)}${dia(fin) === 'hoy' ? '' : ', ' + dia(fin)}` : 'Ya debe haber terminado'}</p>
        <div className="fila"><Boton tipo="pri" onClick={() => A.termina(z)}>Ya salió</Boton><Boton onClick={() => A.falla(z)}>Falló</Boton>{z.pedido && <Boton onClick={() => ve('pedidos', z.pedido.id)}>Ver pedido</Boton>}</div></div>
    </section>
  )
}

function Tarea({ x, i }) {
  const { b, ve, imprime } = useMesa()
  const A = useAcciones()
  const p = x.pedido
  const nombre = p?.cliente.nombre
  const primero = nombre?.split(' ')[0]
  const que = p?.partidas.map((q) => q.nombre + (q.cantidad > 1 ? ` × ${q.cantidad}` : '')).join(', ')
  const F = {
    saca: () => ({ t: `Saca ${x.pieza.nombre.toLowerCase()} de ${x.pieza.partida.nombre}`, s: `Terminó a las ${hora(new Date(new Date(x.pieza.empezo_en).getTime() + x.pieza.minutos * 6e4))}.`, b: ['Ya salió', () => A.termina(x.pieza)] }),
    imprime: () => ({ t: `Pon a imprimir ${x.pieza.partida.nombre}`, s: `${x.pieza.nombre}, ${dura(x.pieza.minutos)}. ${x.grupo.puesto ? 'El color ya está puesto' : 'Hay que cambiar el rollo'}${x.grupo.piezas.length > 1 ? `, y con ese mismo salen ${x.grupo.piezas.length}` : ''}.`, b: ['Imprimir', () => A.empieza(x.pieza)] }),
    comprobante: () => ({ t: `Revisa el pago de ${primero}`, s: `${pesos(x.pago.centavos)} por transferencia, ${que}. Lo mandó ${cuando(x.pago.creado_en)}.`, b: ['Ver comprobante', () => ve('pedidos', p.id)] }),
    revisa: () => ({ t: `Revisa ${que}`, s: `${nombre} ${p.forma === 'efectivo' && p.estado === 'nuevo' ? 'paga en efectivo cuando pase' : 'ya pagó'}, ${cuando(p.pagado_en || p.creado_en)}. ${piezasDe(p).length ? `${piezasDe(p).length} piezas, ${dura(piezasDe(p).reduce((s, z) => s + z.minutos, 0))}.` : 'Sale del estante.'}`, b: piezasDe(p).length ? ['Imprimir', () => imprime({ pedido: p })] : ['Ya la vi', () => A.pasa(p, 'en_cola')] }),
    arma: () => ({ t: `Arma ${que}`, s: 'Foco, prueba prendida, lámina sellada.', b: ['Ya quedó', () => A.pasa(p, 'listo')] }),
    empaca: () => ({ t: `Manda ${que}`, s: `Va a ${p.direccion?.ciudad || 'su casa'}, para ${p.regalo?.para || nombre}.`, b: ['Poner guía', () => A.guia(p)] }),
    avisa: () => ({ t: { listo: `Avísale a ${primero} que ya está`, en_camino: `Mándale la guía a ${primero}`, cobro: `Recuérdale a ${primero} que falta pagar`, resena: `Pregúntale a ${primero} cómo se ve`, regreso: `Saluda a ${primero}` }[x.manda], s: mensaje(b, x.manda, p, sitio).texto, b: ['WhatsApp', () => A.manda(p, x.manda)], wa: true }),
    devuelve: () => ({ t: `Regrésale ${pesos(x.centavos)} a ${primero}`, s: `Pagó ${p.folio} y se canceló${p.motivo_cancelacion ? `: ${p.motivo_cancelacion.toLowerCase()}` : ''}.`, b: ['Ver pedido', () => ve('pedidos', p.id)] }),
    atrasado: () => ({ t: `${que} va tarde`, s: `Se la prometiste a ${primero} para ${dia(p.prometido + 'T12:00:00')}.`, b: ['Ver pedido', () => ve('pedidos', p.id)] }),
    filamento: () => ({ t: x.falta ? `No alcanza el ${x.color.nombre.toLowerCase()}` : `Queda poco ${x.color.nombre.toLowerCase()}`, s: x.falta ? `Hay ${x.queda} g y lo pedido lleva ${x.apartado}.` : `Quedan ${x.queda} g${x.apartado ? ` y ${x.apartado} ya están apartados` : ''}.`, b: ['Ver rollos', () => ve('filamento')], c: x.color.plastico }),
    gato: () => ({ t: x.reporte ? `${x.cuantas === 1 ? 'Alguien reportó una lámpara' : `Hay ${x.cuantas} lámparas reportadas`}` : `${x.cuantas === 1 ? 'Hay una lámpara nueva' : `Hay ${x.cuantas} lámparas nuevas`} en el gato`, s: 'Dales una mirada antes de que las vea más gente.', b: ['Verlas', () => ve('gato')], g: true }),
    historia: () => ({ t: 'Sube la de hoy a tu historia', s: 'El taller ya inventó la de hoy, y la página se la enseña a quien no sabe qué dibujar. Mañana ya es otra.', b: ['Hacer historia', () => ve('contenido')], d: L.laDe(undefined, b.colores.filter((c) => c.activo).map((c) => c.id)) }),
    trae: () => ({ t: 'Di qué trae cada lámpara', s: 'De qué material es, si trae foco y cómo se prende. Es lo primero que pregunta la gente y la página todavía no lo dice.', b: ['Escribirlo', () => ve('ajustes', 'textos')], g: true }),
    respaldo: () => ({ t: 'Baja la copia del mes', s: 'Clientes, pedidos y cuentas en un archivo, por si algo le pasa a la base.', b: ['Bajarla', () => ve('ajustes', 'respaldo')], g: true }),
    estante: () => ({ t: x.modelo.existencias ? `Queda una ${x.modelo.nombre} en el estante` : `Ya no hay ${x.modelo.nombre} en el estante`, s: x.modelo.existencias ? 'Si imprimes otra ahorita, no te quedas sin nada.' : 'La página ya no la vende.', b: ['Ver lámparas', () => ve('lamparas')] }),
  }[x.tipo]()
  const codigo = x.pieza?.partida.codigo || p?.partidas[0]?.codigo
  return (
    <article className={`tarea ${x.peso >= 90 ? 'urge' : ''}`} style={{ '--i': i }}>
      <button type="button" className="cual" onClick={() => p && ve('pedidos', p.id)} aria-label={p ? `Abrir el pedido ${p.folio}` : undefined} tabIndex={p ? 0 : -1}>{F.c ? <Punto c={F.c} /> : F.g ? <Icono n="gato" t={46} /> : <Mini codigo={codigo} d={F.d || x.modelo?.diseno} w={56} h={66} />}</button>
      <div><h2>{F.t}</h2><p>{F.s}</p></div>
      <Boton tipo={i === 0 ? 'pri' : ''} icono={F.wa ? 'wa' : undefined} onClick={F.b[1]}>{F.b[0]}</Boton>
    </article>
  )
}
