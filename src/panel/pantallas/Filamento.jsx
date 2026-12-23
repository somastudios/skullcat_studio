/* Filamento: cuánto queda de verdad, contra lo que ya está pedido */
import { useState } from 'react'
import { datos } from '../../comun/datos/panel.js'
import { useMesa } from '../App.jsx'
import { filamento } from '../logica.js'
import { Boton, Cajon, Campo, Punto, Rollo, centavos, cuando } from '../piezas.jsx'

export default function Filamento() {
  const { b, haz, pregunta } = useMesa()
  const F = filamento(b)
  const [nuevo, setNuevo] = useState(null)
  const N = nuevo || {}
  const pon = (k) => (v) => setNuevo((x) => ({ ...x, [k]: v }))
  return (
    <div className="pantalla">
      <header className="tope"><h1>Filamento</h1><p>{F.some((f) => f.falta) ? `No alcanza el ${F.filter((f) => f.falta).map((f) => f.color.nombre.toLowerCase()).join(' ni el ')} para lo que ya está pedido.` : 'Alcanza para todo lo que está pedido.'}</p><Boton tipo="pri" icono="mas" onClick={() => setNuevo({ color_id: b.colores[0].id, gramos: '1000', costo: '380' })}>Rollo nuevo</Boton></header>
      <div className="rollos">{F.map((f) => <section key={f.color.id} className={`tarjeta ${f.falta ? 'urge' : f.bajo && f.rollos.length ? 'bajo' : ''}`}>
        <h2><Punto c={f.color.plastico} />{f.color.nombre}<span>{f.queda} g</span></h2>
        {f.apartado > 0 && <p>{f.falta ? `Faltan ${f.falta} g para lo pedido.` : `${f.apartado} g ya están apartados.`}</p>}
        {!f.rollos.length && <p>No hay rollo. La página lo sigue vendiendo si está prendido.</p>}
        {f.rollos.map((r) => <div key={r.id} className="rollo-r"><Rollo c={f.color.plastico} l={r.quedan / r.gramos} /><span className="n"><b>{Math.round(r.quedan)} g</b><small>de {Math.round(r.gramos)}{r.marca ? `, ${r.marca}` : ''}</small></span>
          <select value={r.ranura || ''} onChange={(e) => haz(() => datos.rollo({ id: r.id, ranura: +e.target.value || null }), e.target.value ? `Puesto en la ranura ${e.target.value}.` : 'Rollo guardado.')} aria-label="Dónde está el rollo"><option value="">Guardado</option>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>Ranura {n}</option>)}</select>
          <Boton tipo="chico" onClick={() => pregunta({ titulo: 'Pésalo', dice: 'Resta lo que pesa el carrete vacío, casi siempre son 200 g.', campo: '¿Cuánto queda?', inicial: String(Math.round(r.quedan)), modo: 'numeric', unidad: 'g', boton: 'Corregir', si: (t) => haz(() => datos.ajustaRollo(r.id, parseFloat(t) || 0, 'Pesado a mano'), 'Rollo corregido.') })}>Corregir</Boton>
          <Boton tipo="chico" onClick={() => haz(() => datos.rollo({ id: r.id, activo: false, ranura: null }), 'Rollo fuera.')}>Se acabó</Boton></div>)}
        <label className="interruptor chico"><input type="checkbox" role="switch" checked={f.color.activo} onChange={(e) => haz(() => datos.color({ ...f.color, activo: e.target.checked }), e.target.checked ? 'La página ya lo vende.' : 'La página dejó de venderlo.')} /><i /><span>Se vende en la página</span></label>
      </section>)}</div>
      <section><h2 className="sub">Últimos movimientos</h2><ul className="historial">{(b.movimientos || []).slice(0, 14).map((m) => { const r = b.rollos.find((k) => k.id === m.rollo_id); const c = b.colores.find((k) => k.id === r?.color_id); return <li key={m.id}><span><Punto c={c?.plastico} /> {m.gramos > 0 ? '+' : '−'}{Math.abs(Math.round(m.gramos))} g de {c?.nombre.toLowerCase()}{{ impresion: '', falla: ', se tiró', ajuste: ', corregido' }[m.tipo]}{m.nota ? `. ${m.nota}` : ''}</span><time>{cuando(m.creado_en)}</time></li> })}{!b.movimientos?.length && <li>Todavía no hay movimientos. Se apuntan solos cuando termina una pieza.</li>}</ul></section>
      <Cajon abierto={!!nuevo} onCierra={() => setNuevo(null)} titulo="Rollo nuevo" ancho={460}><div className="pregunta"><h2>Rollo nuevo</h2>
        <Campo etiqueta="Color" valor={N.color_id} onListo={pon('color_id')} opciones={b.colores.map((c) => [c.id, c.nombre])} />
        <div className="dos"><Campo etiqueta="Gramos" valor={N.gramos} onEscribe={pon('gramos')} inputMode="numeric" unidad="g" /><Campo etiqueta="Costó" valor={N.costo} onEscribe={pon('costo')} inputMode="decimal" unidad="$" /></div>
        <div className="dos"><Campo etiqueta="Marca" valor={N.marca} onEscribe={pon('marca')} /><Campo etiqueta="Material" valor={N.material || 'PETG'} onListo={pon('material')} opciones={[['PETG', 'PETG'], ['PLA', 'PLA'], ['TPU', 'TPU']]} /></div>
        {N.material === 'PLA' && <p className="chico">El PLA se ablanda cerca de los 60 °C. Para una lámpara que pasa horas prendida conviene PETG.</p>}
        <label className="interruptor"><input type="checkbox" role="switch" checked={!!N.gasto} onChange={(e) => pon('gasto')(e.target.checked)} /><i /><span>Apuntarlo también como gasto</span></label>
        <div className="fila"><Boton tipo="pri" onClick={async () => { const costo = centavos(N.costo); const ok = await haz(async () => { await datos.rollo({ color_id: N.color_id, gramos: +N.gramos || 1000, marca: N.marca || '', material: N.material || 'PETG', costo_centavos: costo }); if (N.gasto && costo) await datos.gasto({ concepto: `Filamento ${b.colores.find((c) => c.id === N.color_id).nombre.toLowerCase()}`, centavos: costo, categoria: 'filamento' }) }, 'Rollo guardado.'); if (ok !== false) setNuevo(null) }}>Guardar rollo</Boton></div></div></Cajon>
      <NuevoColor />
    </div>
  )
}
/** Un color que no estaba: se toma del filamento apagado y de una foto prendida. */
function NuevoColor() {
  const { b, haz } = useMesa()
  const [x, setX] = useState(null)
  const pon = (k) => (e) => setX((v) => ({ ...v, [k]: e.target.value }))
  return (<>
    <Boton onClick={() => setX({ nombre: '', plastico: '#d8b13c', luz: '#ffc64a', orilla: '#8a5208' })}>Agregar un color que no está</Boton>
    <Cajon abierto={!!x} onCierra={() => setX(null)} titulo="Color nuevo" ancho={460}>{x && <div className="pregunta"><h2>Color nuevo</h2><p>Toma el primero del rollo y los otros dos con el gotero, de una foto con la lámpara prendida.</p>
      <Campo etiqueta="Cómo se llama" valor={x.nombre} onEscribe={(v) => setX((q) => ({ ...q, nombre: v }))} />
      {[['plastico', 'Apagado'], ['luz', 'Prendido, en el centro'], ['orilla', 'Prendido, en la orilla']].map(([k, t]) => <label key={k} className="gotero"><input type="color" value={x[k]} onChange={pon(k)} /><span>{t}</span></label>)}
      <div className="fila"><Boton tipo="pri" onClick={async () => { const id = x.nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); if (!id) return; if ((await haz(() => datos.color({ id, numero: Math.max(...b.colores.map((c) => c.numero)) + 1, nombre: x.nombre.trim(), plastico: x.plastico, luz: x.luz, orilla: x.orilla, activo: true }), `${x.nombre} ya se puede vender.`)) !== false) setX(null) }}>Guardar color</Boton></div></div>}</Cajon></>)
}
