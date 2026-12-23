/* Clientes: quién ha comprado, qué se llevó y cuándo le toca saber de ti */
import { useRef, useState } from 'react'
import { datos } from '../../comun/datos/panel.js'
import { useMesa } from '../App.jsx'
import { useAcciones } from '../acciones.js'
import { clientes, dias } from '../logica.js'
import { clientesDe } from '../mudanza.js'
import { Boton, Cajon, Campo, Icono, Interruptor, Mini, Vacio, dia, guarda, pesos } from '../piezas.jsx'

const limpio = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export default function Clientes() {
  const { b, haz, ve, di, pregunta, dueno } = useMesa()
  const archivo = useRef()
  const trae = async (f) => {
    const l = f && clientesDe(await f.text())
    if (!l) return di('Ese archivo no trae nombre y teléfono. En Shopify: Clientes, Exportar, CSV.', true)
    const con = l.filter((c) => c.telefono).length
    pregunta({
      titulo: `Son ${l.length} clientes`,
      dice: `${con} traen teléfono y se pueden traer. A nadie se le escribe, y quien no aceptó mensajes allá, aquí tampoco los recibe.`,
      boton: 'Traerlos',
      si: async () => {
        const r = await haz(() => datos.traeClientes(l))
        if (r !== false) di(`Llegaron ${r.nuevos}${r.ya ? `, ${r.ya} ya estaban` : ''}.`)
        return r
      },
    })
  }
  const A = useAcciones()
  const [q, setQ] = useState('')
  const [id, setId] = useState(null)
  const T = clientes(b)
  const C = T.filter((c) => limpio(c.nombre + c.telefono).includes(limpio(q)))
  const x = T.find((c) => c.id === id)
  const repiten = T.filter((c) => c.pedidos.length > 1).length
  const csv = () => guarda('clientes.csv', '\uFEFFNombre,WhatsApp,Pedidos,Lámparas,Ha gastado,Último pedido,Acepta mensajes\n' + T.map((c) => [`"${c.nombre.replace(/"/g, '""')}"`, c.telefono, c.pedidos.length, c.lamparas, c.gasto / 100, c.ultimo.slice(0, 10), c.avisos ? 'sí' : 'no'].join(',')).join('\n'), 'text/csv')
  return (
    <div className="pantalla">
      <header className="tope"><h1>Clientes</h1><div className="busca hundido"><Icono n="busca" t={20} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre o teléfono" aria-label="Buscar clientes" /></div><Boton icono="baja" onClick={csv}>Excel</Boton>{dueno && <Boton icono="sube" onClick={() => archivo.current.click()}>Traer de Shopify</Boton>}<input ref={archivo} type="file" hidden accept=".csv,text/csv" onChange={(e) => (trae(e.target.files[0]), (e.target.value = ''))} /></header>
      {T.length > 0 && <p className="lee">{T.length} {T.length === 1 ? 'persona ha comprado' : 'personas han comprado'}{repiten ? ` y ${repiten === 1 ? 'una regresó' : `${repiten} regresaron`} por otra` : ''}.</p>}
      {C.length ? <div className="lista">{C.map((c) => <button key={c.id} type="button" className="renglon" onClick={() => setId(c.id)}><i className="inicial">{c.nombre[0]}</i><span><b>{c.nombre}</b><small>{c.lamparas} {c.lamparas === 1 ? 'lámpara' : 'lámparas'}, la última {dia(c.ultimo)}</small></span><span className="vitrina">{c.pedidos.flatMap((p) => p.partidas).slice(0, 5).map((x) => <Mini key={x.id} codigo={x.codigo} w={38} h={46} />)}</span><span className="der"><b>{pesos(c.gasto)}</b></span></button>)}</div> : <Vacio>{q ? 'No hay nadie con ese nombre.' : 'Todavía no hay clientes. Se guardan solos con su primer pedido.'}</Vacio>}
      <Cajon abierto={!!x} onCierra={() => setId(null)} titulo="Cliente">{x && <div className="detalle"><h1>{x.nombre}</h1><p>{pesos(x.gasto)} en {x.pedidos.length} {x.pedidos.length === 1 ? 'pedido' : 'pedidos'}. {dias(x.ultimo) > 90 ? `Lleva ${Math.round(dias(x.ultimo) / 30)} meses sin venir.` : ''}</p>
        <div className="fila"><Boton tipo="pri" icono="wa" onClick={() => window.open(`https://wa.me/52${x.telefono}`, '_blank', 'noopener')}>WhatsApp</Boton>{x.pedidos[0]?.estado === 'entregado' && x.avisos && <Boton onClick={() => A.manda(x.pedidos[0], 'regreso')}>Invitar a que regrese</Boton>}</div>
        <Interruptor si={x.avisos} onCambia={(v) => haz(() => datos.cliente(x.id, { avisos: v }))} ayuda="Fuera de sus pedidos, solo se le escribe si aceptó.">Acepta que le escriban</Interruptor>
        <Campo etiqueta="Lo que hay que saber" filas={2} valor={x.nota} onListo={(v) => haz(() => datos.cliente(x.id, { nota: v }), 'Guardado.')} placeholder="Le gustan los tonos cálidos, tiene un gato" />
        <h2>Lo que se ha llevado</h2><div className="lista">{x.pedidos.map((p) => <button key={p.id} type="button" className="renglon" onClick={() => ve('pedidos', p.id)}><Mini codigo={p.partidas[0]?.codigo} w={40} h={48} /><span><b>{p.partidas.map((k) => k.nombre).join(', ')}</b><small>{p.folio}, {dia(p.creado_en)}</small></span><span className="der"><b>{pesos(p.total_centavos)}</b></span></button>)}</div></div>}</Cajon>
    </div>
  )
}
