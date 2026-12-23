/* Dinero: primero la frase, luego los números */
import { useState } from 'react'
import { datos } from '../../comun/datos/panel.js'
import { debe } from '../../comun/reglas.js'
import { useMesa } from '../App.jsx'
import { Llegan } from '../Llegan.jsx'
import { cuentas, porMes } from '../logica.js'
import { Boton, Campo, Medidor, Selector, Vacio, centavos, cerca, dia, guarda, pesos } from '../piezas.jsx'

const CAT = [['filamento', 'Filamento'], ['focos', 'Focos y sockets'], ['empaque', 'Empaque'], ['envios', 'Envíos'], ['maquina', 'Máquina'], ['publicidad', 'Publicidad'], ['otro', 'Otro']]
export default function Dinero() {
  const { b, haz, ve } = useMesa()
  const [v, setV] = useState('mes')
  const h = new Date()
  const desde = { mes: new Date(h.getFullYear(), h.getMonth(), 1), tres: new Date(h.getFullYear(), h.getMonth() - 2, 1), todo: new Date(2020, 0, 1) }[v]
  const k = cuentas(b, desde)
  const M = porMes(b)
  const tope = Math.max(1, ...M.map((m) => m.ventas))
  const ant = M[M.length - 2]
  const act = M[M.length - 1]
  const [g, setG] = useState({ concepto: '', centavos: '', categoria: 'filamento' })
  const [vuelta, setVuelta] = useState(0)
  const deben = b.pedidos.filter((p) => !['cancelado', 'entregado'].includes(p.estado) && debe(p) > 0 || (p.estado === 'entregado' && debe(p) > 0))
  const csv = () => guarda(`ventas-${desde.toISOString().slice(0, 10)}.csv`, '\uFEFFFolio,Fecha,Cliente,Lámpara,Cantidad,Precio,Costo,Deja,Forma de pago,Estado\n' + b.pedidos.filter((p) => new Date(p.creado_en) >= desde).flatMap((p) => p.partidas.map((x) => [p.folio, p.creado_en.slice(0, 10), `"${p.cliente.nombre}"`, `"${x.nombre}"`, x.cantidad, x.precio_centavos / 100, x.costo_centavos / 100, (x.precio_centavos - x.costo_centavos) / 100, p.forma, p.estado].join(','))).join('\n'), 'text/csv')
  return (
    <div className="pantalla">
      <header className="tope"><h1>Dinero</h1><Selector nombre="De cuándo" valor={v} onCambia={setV} opciones={[['mes', 'Este mes'], ['tres', 'Tres meses'], ['todo', 'Todo']]} /><Boton icono="baja" onClick={csv}>Excel</Boton></header>
      <p className="lee">{k.lamparas ? `${v === 'mes' ? 'Este mes van' : 'Van'} ${k.lamparas} ${k.lamparas === 1 ? 'lámpara vendida' : 'lámparas vendidas'}. De cada $100 que entran, te quedan $${Math.round((k.gana / k.ventas) * 100)}.` : 'Todavía no hay ventas en estas fechas.'}{v === 'mes' && ant.ventas > 0 ? ` El mes pasado fueron ${pesos(ant.ventas)}.` : ''}</p>
      <div className="fichas"><div className="ficha"><small>Vendido</small><b>{pesos(k.ventas)}</b></div><div className="ficha"><small>Hacerlas costó</small><b>{cerca(k.costo)}</b></div><div className="ficha buena"><small>Te deja</small><b>{cerca(k.gana)}</b></div><div className="ficha"><small>Por cobrar</small><b>{pesos(k.porCobrar)}</b></div></div>
      <section className="tarjeta"><h2>Por mes</h2><div className="barras" role="img" aria-label={`Ventas por mes: ${M.map((m) => `${m.mes.toLocaleDateString('es-MX', { month: 'long' })} ${pesos(m.ventas)}, te dejó ${cerca(m.gana)}`).join('. ')}`}>{M.map((m) => <div key={+m.mes} className={m === act ? 'act' : ''} data-dice={m.ventas ? `Te dejó ${cerca(m.gana)}` : undefined}><b>{m.ventas ? pesos(m.ventas) : ''}</b><span style={{ height: `${(m.ventas / tope) * 100}%` }}><i style={{ height: `${m.ventas ? (m.gana / m.ventas) * 100 : 0}%` }} /></span><small>{m.mes.toLocaleDateString('es-MX', { month: 'short' })}</small></div>)}</div><p className="leyenda"><i className="gana" />Te deja<i />Lo que costó y el envío</p></section>
      <div className="dos-col">
        <section className="tarjeta"><h2>Cuáles dejan más</h2>{k.porCual.length ? <ul className="cual-deja">{k.porCual.map((x) => <li key={x.nombre}><span><b>{x.nombre}</b><small>{x.cuantas} {x.cuantas === 1 ? 'vendida' : 'vendidas'}</small></span><Medidor de={x.gana} total={k.porCual[0].gana || 1} /><b>{cerca(x.gana)}</b></li>)}</ul> : <p>Aquí vas a ver qué lámpara conviene enseñar más.</p>}</section>
        <section className="tarjeta"><h2>Por cobrar</h2>{deben.length ? <div className="lista">{deben.map((p) => <button key={p.id} type="button" className="renglon" onClick={() => ve('pedidos', p.id)}><span><b>{p.cliente.nombre}</b><small>{p.folio}, {dia(p.creado_en)}</small></span><span className="der"><b>{pesos(debe(p))}</b></span></button>)}</div> : <p>Nadie te debe nada.</p>}</section>
      </div>
      <Llegan desde={desde} />
      <section className="tarjeta"><h2>Gastos<span>{pesos(k.gastos)}</span></h2><div key={vuelta} className="gasto"><Campo etiqueta="En qué" valor={g.concepto} onEscribe={(t) => setG((x) => ({ ...x, concepto: t }))} /><Campo etiqueta="Cuánto" unidad="$" inputMode="decimal" onEscribe={(t) => setG((x) => ({ ...x, centavos: t }))} /><Campo etiqueta="De qué" valor={g.categoria} onListo={(t) => setG((x) => ({ ...x, categoria: t }))} opciones={CAT} /><Boton onClick={async () => { if (g.concepto.trim().length < 2 || !centavos(g.centavos)) return; if ((await haz(() => datos.gasto({ concepto: g.concepto.trim(), centavos: centavos(g.centavos), categoria: g.categoria }), 'Gasto apuntado.')) !== false) (setG({ concepto: '', centavos: '', categoria: g.categoria }), setVuelta(vuelta + 1)) }}>Apuntar</Boton></div>
        <ul className="historial">{b.gastos.slice(0, 12).map((x) => <li key={x.id}><span>{x.concepto}<small> {CAT.find((c) => c[0] === x.categoria)?.[1].toLowerCase()}</small></span><b>{pesos(x.centavos)}</b><time>{dia(x.fecha + 'T12:00:00')}</time><button type="button" className="quita" aria-label={`Borrar ${x.concepto}`} onClick={() => haz(() => datos.quitaGasto(x.id), 'Gasto borrado.')}>×</button></li>)}</ul></section>
      {!b.pedidos.length && <Vacio>En cuanto se venda la primera, aquí vas a ver cuánto deja.</Vacio>}
      {b.ajustes.costos?.ejemplo && <p className="chico">Lo que cuesta cada lámpara se calcula con números de ejemplo. Pon los tuyos en Ajustes para que esto sea de verdad.</p>}
    </div>
  )
}
