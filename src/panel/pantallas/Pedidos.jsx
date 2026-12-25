/* Los pedidos: en tablero cuando hay espacio, en lista cuando no. Y el pedido completo en un cajón. */
import { useEffect, useMemo, useState } from 'react'
import * as L from '../../../motor/index.js'
import { datos } from '../../comun/datos/panel.js'
import { ABIERTOS, debe, ESTADOS, pagado, piezasDe } from '../../comun/reglas.js'
import { pintaLamina } from '../../pagina/lamina.js'
import { sitio, useMesa } from '../App.jsx'
import { useAcciones } from '../acciones.js'
import { etiqueta } from '../etiqueta.js'
import { Lampara3D } from '../Lampara3D.jsx'
import { deja } from '../logica.js'
import { Boton, Cajon, Campo, Icono, Medidor, Mini, Selector, Tinta, Vacio, centavos, cerca, cuando, dia, dura, guarda, hora, pesos } from '../piezas.jsx'
import { ligaSigue } from '../../comun/ligas.js'

const limpio = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export function Pedidos() {
  const { b, ve } = useMesa()
  const [q, setQ] = useState('')
  const [ver, setVer] = useState('abiertos')
  const P = useMemo(() => {
    const t = limpio(q.trim())
    return b.pedidos.filter((p) => (t ? limpio(`${p.folio} ${p.cliente.nombre} ${p.cliente.telefono} ${p.partidas.map((x) => x.nombre).join(' ')}`).includes(t) : ver === 'abiertos' ? ABIERTOS.includes(p.estado) : ver === 'entregados' ? p.estado === 'entregado' : p.estado === 'cancelado'))
  }, [b, q, ver])
  const tablero = ver === 'abiertos' && !q
  const columnas = ABIERTOS.filter((e) => e !== 'en_camino' || P.some((p) => p.estado === e))
  return (
    <div className="pantalla">
      <header className="tope"><h1>Pedidos</h1><div className="busca hundido"><Icono n="busca" t={20} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Folio, nombre o teléfono" aria-label="Buscar pedidos" /></div>
        <Selector nombre="Qué pedidos ver" valor={ver} onCambia={setVer} opciones={[['abiertos', 'Abiertos'], ['entregados', 'Entregados'], ['cancelados', 'Cancelados']]} /></header>
      {!P.length ? <Vacio>{q ? 'No hay nada con ese nombre, prueba con el folio.' : ver === 'abiertos' ? 'No hay pedidos abiertos. El que siga va a caer aquí.' : 'Aquí todavía no hay nada.'}</Vacio>
        : tablero ? <div className="tablero" style={{ '--cols': columnas.map((e) => (P.some((p) => p.estado === e) ? 'minmax(190px, 1.35fr)' : 'minmax(116px, 0.7fr)')).join(' ') }}>{columnas.map((e) => {
          const l = P.filter((p) => p.estado === e)
          return <section key={e} className={`columna ${l.length ? '' : 'sola'}`} aria-label={ESTADOS[e].nombre}><h2>{ESTADOS[e].nombre}<span>{l.length}</span></h2><div>{l.map((p) => <Tarjeta key={p.id} p={p} onClick={() => ve('pedidos', p.id)} />)}{!l.length && <p className="nada">{ESTADOS[e].dice}</p>}</div></section>
        })}</div>
        : <div className="lista">{P.map((p) => <button key={p.id} type="button" className="renglon" onClick={() => ve('pedidos', p.id)}><Mini codigo={p.partidas[0]?.codigo} w={40} h={48} /><span><b>{p.partidas.map((x) => x.nombre).join(', ')}</b><small>{p.folio}, {p.cliente.nombre}</small></span><span className="der"><b>{pesos(p.total_centavos)}</b><small>{dia(p.entregado_en || p.creado_en)}</small></span></button>)}</div>}
    </div>
  )
}
function Tarjeta({ p, onClick }) {
  const Z = piezasDe(p).filter((z) => ['en_cola', 'imprimiendo', 'lista'].includes(z.estado))
  const hechas = Z.filter((z) => z.estado === 'lista').length
  const tarde = p.prometido && new Date(p.prometido + 'T23:59:59') < new Date() && p.estado !== 'nuevo'
  return (
    <button type="button" className="tarjeta pedido" onClick={onClick}>
      <Mini codigo={p.partidas[0]?.codigo} w={48} h={58} />
      <span className="q"><b>{p.partidas[0]?.nombre}{p.partidas.length > 1 ? ` y ${p.partidas.length - 1} más` : ''}</b><small>{p.cliente.nombre}</small><small className={tarde ? 'mal' : ''}>{p.estado === 'nuevo' ? (p.pagos.some((g) => g.estado === 'en_revision') ? 'Mandó comprobante' : p.forma === 'efectivo' ? 'Paga al recoger' : 'Sin pagar') : `Para ${dia(p.prometido + 'T12:00:00')}`}</small></span>
      <span className="ico">{p.regalo && <Icono n="regalo" t={18} />}<Icono n={p.entrega === 'envio' ? 'camion' : 'casa'} t={18} /></span>
      {['en_cola', 'imprimiendo'].includes(p.estado) && Z.length > 0 && <Medidor de={hechas + Z.filter((z) => z.estado === 'imprimiendo').reduce((s, z) => s + (z.capas ? z.capa / z.capas : 0), 0)} total={Z.length} tono="luz" />}
    </button>
  )
}

const PASO = { nuevo: null, pagado: ['en_cola', 'Mandar a la cola'], en_cola: null, imprimiendo: null, acabados: ['listo', 'Ya está armada'], listo: ['entregado', 'Se la llevaron'], en_camino: ['entregado', 'Ya le llegó'] }
export function DetallePedido() {
  const { b, id, ve, haz, pregunta, di, imprime } = useMesa()
  const A = useAcciones()
  const p = location.hash.startsWith('#/pedidos/') ? b.pedidos.find((x) => String(x.id) === id) : null
  const [cual, setCual] = useState(0)
  const [abre, setAbre] = useState(false)
  useEffect(() => (setCual(0), setAbre(false)), [id])
  const cierra = () => ve('pedidos')
  if (!p) return <Cajon abierto={false} onCierra={cierra} titulo="" />
  const x = p.partidas[Math.min(cual, p.partidas.length - 1)]
  const d = x.codigo ? L.descifra(x.codigo) : null
  const plan = d && L.planea(d)
  const Z = x.piezas.filter((z) => z.estado !== 'cancelada')
  const falta = debe(p)
  const rev = p.pagos.find((g) => g.estado === 'en_revision')
  const dj = deja(x)
  const baja = async () => {
    const { paquete } = await import('../../../motor/archivos.js')
    guarda(`${p.folio}-${x.nombre.normalize('NFD').replace(/[^\w]+/g, '-')}.zip`, paquete(d, { nombre: x.nombre, folio: p.folio, extra: `Para ${p.regalo?.para || p.cliente.nombre}. ${p.regalo?.mensaje ? `La lámina dice: ${p.regalo.mensaje}` : ''}${p.nota ? ` Nota: ${p.nota}` : ''}` }), 'application/zip')
    di('Va el zip con las piezas, la base y la hoja de taller.')
  }
  const lamina = async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 1080, height: 1350 })
    await pintaLamina(c, d, x.nombre, { fecha: new Date(p.creado_en), ruta: '../' })
    c.toBlob((q) => guarda(`${p.folio}-lamina.png`, q))
  }
  const porSalir = (['pagado', 'en_cola', 'imprimiendo'].includes(p.estado) || (p.estado === 'nuevo' && p.forma === 'efectivo')) && p.partidas.some((q) => q.piezas.some((z) => z.estado === 'en_cola')) && !p.partidas.some((q) => q.piezas.some((z) => z.estado === 'imprimiendo'))
  const principal = p.estado === 'listo' && p.entrega === 'envio' ? <Boton tipo="pri" icono="camion" onClick={() => A.guia(p)}>Ya salió</Boton> : porSalir ? <Boton tipo="pri" icono="impresora" onClick={() => imprime({ pedido: p })}>Imprimir</Boton> : PASO[p.estado] ? <Boton tipo="pri" onClick={() => A.pasa(p, PASO[p.estado][0])}>{PASO[p.estado][1]}</Boton> : p.estado === 'nuevo' && p.forma === 'efectivo' ? <Boton tipo="pri" onClick={() => A.pasa(p, 'en_cola')}>Mandar a la cola</Boton> : null
  const manda = { nuevo: 'cobro', pagado: 'recibido', en_cola: 'recibido', imprimiendo: 'imprimiendo', acabados: 'imprimiendo', listo: 'listo', en_camino: 'en_camino', entregado: 'resena' }[p.estado]
  return (
    <Cajon abierto onCierra={cierra} titulo={`Pedido ${p.folio}`} ancho={620}>
      <div className="detalle">
        <div className="escenario">{d ? <Lampara3D codigo={x.codigo} alto={330} abre={abre} zoom={abre ? 0.8 : 0.98} /> : <Mini codigo={x.codigo} w={160} h={190} />}
          <div className="titulo"><span className="folio">{p.folio}</span><h1>{x.nombre}</h1><p>{ESTADOS[p.estado].nombre}{ESTADOS[p.estado].dice ? `. ${ESTADOS[p.estado].dice}.` : '.'}</p></div></div>
        {p.partidas.length > 1 && <div className="cuales">{p.partidas.map((q, i) => <button key={q.id} type="button" className="chip" aria-pressed={i === cual} onClick={() => setCual(i)}>{q.nombre}{q.cantidad > 1 ? ` × ${q.cantidad}` : ''}</button>)}</div>}
        <div className="fila">{principal}{porSalir && ['nuevo', 'pagado'].includes(p.estado) && <Boton onClick={() => A.pasa(p, 'en_cola')}>Mandar a la cola</Boton>}{d && <Boton tipo={principal ? '' : 'pri'} icono="baja" onClick={baja}>Descargar para imprimir</Boton>}{manda && p.cliente && <Boton icono="wa" onClick={() => A.manda(p, manda)}>WhatsApp</Boton>}</div>

        {rev && <section className="tarjeta aviso"><h2>Mandó su comprobante</h2><p>{pesos(rev.centavos)}, {cuando(rev.creado_en)}.</p><Comprobante ruta={rev.comprobante} /><div className="fila"><Boton tipo="pri" onClick={() => haz(() => datos.revisaComprobante(rev.id, true), 'Pago aprobado.')}>Sí cayó</Boton><Boton onClick={() => pregunta({ titulo: 'El pago no cayó', dice: 'El pedido sigue abierto y puede mandar otro comprobante.', campo: '¿Qué pasó?', boton: 'Rechazarlo', peligro: true, si: (t) => haz(() => datos.revisaComprobante(rev.id, false, t), 'Comprobante rechazado.') })}>No cayó</Boton></div></section>}

        <section><h2>Quién y cómo</h2><dl className="datos"><dt>{p.regalo ? 'Lo pidió' : 'Es para'}</dt><dd>{p.cliente.nombre}, <a href={`tel:${p.cliente.telefono}`}>{p.cliente.telefono.replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3')}</a></dd>
          {p.regalo && <><dt>Es un regalo</dt><dd>Para {p.regalo.para || 'alguien'}. {p.regalo.mensaje ? `La lámina dice «${p.regalo.mensaje.replace(/\.$/, '')}»` : 'Sin mensaje'}. Va sin precio.</dd></>}
          <dt>Entrega</dt><dd>{p.entrega === 'envio' ? <>{[p.direccion?.calle, p.direccion?.colonia, p.direccion?.cp, p.direccion?.ciudad, p.direccion?.estado].filter(Boolean).join(', ')}{p.direccion?.referencias && <><br />{p.direccion.referencias}</>}</> : p.entrega === 'mano' ? 'En la mano' : 'Pasa por ella'}{p.guia && <><br />Guía {p.guia}</>}</dd>
          <dt>Prometida para</dt><dd><input type="date" className="fecha" value={p.prometido || ''} onChange={(e) => haz(() => datos.anotaPedido(p.id, { prometido: e.target.value || null }))} aria-label="Fecha prometida" /></dd>{p.nota && <><dt>Nota</dt><dd>{p.nota}</dd></>}</dl></section>

        {d && <section><h2>La lámpara</h2><dl className="datos"><dt>Color</dt><dd>{[...new Set(d.colores)].map((c) => <Tinta key={c} b={b} id={c} />)}{plan.cambios > 0 && <span> {plan.cambios} {plan.cambios === 1 ? 'cambio' : 'cambios'}</span>}</dd>{L.diceGrabado(d) && <><dt>Grabado</dt><dd>{L.diceGrabado(d)}</dd></>}<dt>Medidas</dt><dd>{Math.round(L.medidas(d).frente)} mm de ancho, {Math.round(L.medidas(d).alto)} de alto</dd><dt>Foco</dt><dd>{plan.foco.nombre}</dd><dt>Plástico</dt><dd>{Math.round(x.gramos)} g con todo y base</dd>
          <dt>Te deja</dt><dd>{cerca(dj.gana)} de {pesos(dj.venta)}, {Math.round(dj.pct * 100)} %</dd></dl>
          {plan.avisos.length > 0 && <ul className="avisos">{plan.avisos.map((a) => <li key={a}>{a}</li>)}</ul>}
          <div className="fila">{plan.piezas.length > 1 && <Boton tipo="chico" onClick={() => setAbre(!abre)}>{abre ? 'Armarla' : 'Ver cómo se arma'}</Boton>}<Boton tipo="chico" onClick={lamina}>Lámina</Boton><Boton tipo="chico" onClick={() => etiqueta(p, x, sitio)}>Etiqueta</Boton><Boton tipo="chico" icono="copia" onClick={() => navigator.clipboard.writeText(x.codigo).then(() => di('Código copiado.'))}>Código</Boton></div></section>}

        {Z.length > 0 && <section><h2>Piezas</h2><ul className="piezas">{Z.map((z) => <li key={z.id} className={z.estado}><span className="n"><b>{z.nombre}{z.intento > 1 ? `, intento ${z.intento}` : ''}</b><small>{Math.round(z.gramos)} g, {dura(z.minutos)}{z.estado === 'fallo' && z.nota ? `. ${z.nota}` : ''}</small></span>
          {z.estado === 'imprimiendo' ? <><Medidor de={z.capa} total={z.capas || 1} tono="luz" /><Boton tipo="chico" onClick={() => A.termina({ ...z, partida: x })}>Ya salió</Boton><Boton tipo="chico" onClick={() => A.falla({ ...z, partida: x })}>Falló</Boton></> : z.estado === 'en_cola' ? (['en_cola', 'imprimiendo', 'acabados'].includes(p.estado) ? <Boton tipo="chico" onClick={() => A.empieza({ ...z, partida: x, pedido: p })}>Imprimir</Boton> : <span className="estado">Espera</span>) : <span className="estado">{z.estado === 'lista' ? 'Lista' : 'Falló'}</span>}</li>)}</ul></section>}
        {x.de_existencia && <p>Esta sale del estante, no hay que imprimirla.</p>}

        <section><h2>Dinero</h2><dl className="datos cuenta"><dt>Lámparas</dt><dd>{pesos(p.subtotal_centavos)}</dd>{p.envio_centavos > 0 && <><dt>Envío</dt><dd>{pesos(p.envio_centavos)}</dd></>}{p.descuento_centavos > 0 && <><dt>Descuento</dt><dd>−{pesos(p.descuento_centavos)}</dd></>}<dt><b>Total</b></dt><dd><b>{pesos(p.total_centavos)}</b></dd>
          {p.pagos.map((g) => <div key={g.id} className="pago"><dt>{{ mercadopago: 'Mercado Pago', transferencia: 'Transferencia', efectivo: 'Efectivo' }[g.forma]}{g.centavos < 0 ? ', devolución' : ''}</dt><dd className={g.estado}>{pesos(g.centavos)} <small>{{ aprobado: 'pagado', en_revision: 'por revisar', rechazado: 'rechazado', pendiente: 'pendiente', devuelto: 'devuelto' }[g.estado]}{g.modo === 'prueba' ? ', de prueba' : ''}</small></dd></div>)}
          {falta > 0 && p.estado !== 'cancelado' && <><dt>Falta</dt><dd className="mal">{pesos(falta)}</dd></>}</dl>
          <div className="fila">{falta > 0 && p.estado !== 'cancelado' && <Boton tipo="chico" onClick={() => pregunta({ titulo: 'Ya me pagó', dice: `Faltan ${pesos(falta)}. Apunta lo que te dio.`, campo: '¿Cuánto?', inicial: String(falta / 100), modo: 'decimal', unidad: '$', boton: 'Apuntarlo', si: (t) => haz(() => datos.cobra(p.id, centavos(t), p.forma === 'mercadopago' ? 'efectivo' : p.forma), 'Cobro apuntado.') })}>Ya me pagó</Boton>}{pagado(p) > 0 && <Boton tipo="chico" onClick={() => pregunta({ titulo: 'Devolver dinero', dice: p.pagos.some((g) => g.forma === 'mercadopago' && g.estado === 'aprobado') ? `Pagó ${pesos(pagado(p))}. El dinero regresa por Mercado Pago a quien pagó, y no hay marcha atrás.` : `Pagó ${pesos(pagado(p))}. Aquí se apunta, el dinero lo regresas tú.`, campo: '¿Cuánto?', inicial: String(pagado(p) / 100), modo: 'decimal', unidad: '$', boton: 'Devolver', peligro: true, si: (t) => haz(() => datos.devuelve(p, centavos(t), 'Devolución al cliente'), 'Devolución hecha.') })}>Devolver</Boton>}</div></section>

        <section><h2>Notas del taller</h2><Campo valor={p.nota_taller} filas={2} aria-label="Notas del taller" placeholder="Solo las ve el equipo" onListo={(v) => haz(() => datos.anotaPedido(p.id, { nota_taller: v }))} /></section>
        <section><h2>Lo que ha pasado</h2><ol className="historial">{[...p.historial].reverse().map((h) => <li key={h.id}><span>{QUE[h.que] || h.que}{h.detalle && !['nuevo'].includes(h.que) ? `. ${h.detalle}` : ''}</span><time>{dia(h.creado_en)}, {hora(h.creado_en)}</time></li>)}</ol></section>
        <div className="fila"><Boton tipo="chico" onClick={() => window.open(ligaSigue(p.token, { mas: b.demo ? '&ejemplo' : '' }), '_blank', 'noopener')} icono="ojo">Lo que ve el cliente</Boton>{!['entregado', 'cancelado', 'en_camino'].includes(p.estado) && <Boton tipo="chico peligro" onClick={() => A.cancela(p)}>Cancelar pedido</Boton>}</div>
      </div>
    </Cajon>
  )
}
const QUE = { nuevo: 'Cayó el pedido', pagado: 'Quedó pagado', en_cola: 'Entró a la cola', imprimiendo: 'Empezó a imprimirse', acabados: 'Salió la última pieza', listo: 'Quedó lista', en_camino: 'Salió por paquetería', entregado: 'Se entregó', cancelado: 'Se canceló', comprobante: 'Mandó comprobante', pago_aprobado: 'Pago aprobado', pago_rechazado: 'Pago rechazado', pago_pendiente: 'Pago en camino', cobrado: 'Cobrado', devuelto: 'Devolución', fallo: 'Falló una pieza', impresora: 'La impresora avisó', pago_raro: 'Llegó un pago raro' }
function Comprobante({ ruta }) {
  const [u, setU] = useState(null)
  useEffect(() => void (ruta && datos.comprobanteUrl(ruta).then(setU, () => {})), [ruta])
  if (!ruta) return <p className="chico">No trae foto.</p>
  return u ? <a href={u} target="_blank" rel="noopener"><img className="comprobante" src={u} alt="Comprobante de la transferencia" /></a> : <p className="chico">Abriendo la foto…</p>
}
