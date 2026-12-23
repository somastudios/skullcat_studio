/* Venta rápida: para el bazar o el que pide por mensaje. Pensada para hacerse con una mano. */
import { useMemo, useState } from 'react'
import * as L from '../../../motor/index.js'
import { datos } from '../../comun/datos/panel.js'
import { useMesa } from '../App.jsx'
import { Boton, Campo, Mini, Punto, Selector, centavos, pesos } from '../piezas.jsx'

export default function Venta() {
  const { b, haz, ve } = useMesa()
  const [x, setX] = useState([])
  const [codigo, setCodigo] = useState('')
  const [f, setF] = useState({ forma: 'efectivo', modo: 'mano', nombre: '', telefono: '', descuento: '' })
  const pon = (k) => (v) => setF((q) => ({ ...q, [k]: v }))
  const M = b.modelos.filter((m) => m.activo)
  const pone = (it) => setX((l) => {
    const i = l.findIndex((q) => q.k === it.k)
    return i < 0 ? [...l, { ...it, n: 1 }] : l.map((q, j) => (j === i ? { ...q, n: q.n + 1 } : q))
  })
  const total = useMemo(() => x.reduce((s, q) => s + q.centavos * q.n, 0), [x])
  const desc = Math.min(total, centavos(f.descuento))
  const cobrar = total - desc
  const otro = () => {
    const d = L.descifra(codigo)
    if (!d) return
    pone({ k: codigo, nombre: 'A la medida', diseno: d, codigo: L.codifica(d), colores: d.colores, centavos: L.precio(d, b.ajustes.tarifas).centavos, medida: true })
    setCodigo('')
  }
  const vende = async () => {
    const tel = f.telefono.replace(/\D/g, '').slice(-10)
    const partidas = x.map((q) => {
      const d = q.diseno && L.sanea({ ...q.diseno, colores: q.medida ? q.diseno.colores : [q.color] })
      const p = d && L.planea(d)
      const c = p ? L.cuesta(p, b.ajustes.costos).total : 0
      const piezas = p ? [...p.piezas.map((z, i) => ({ nombre: p.piezas.length > 1 ? `Pieza ${'ABCDEFGH'[i]}` : 'Pantalla', colores: z.colores, gramos: z.gramos, minutos: Math.round(z.segundos / 60), capas: z.capas })), { nombre: 'Base', colores: ['base'], gramos: p.base.gramos, minutos: Math.round(p.base.segundos / 60), capas: Math.round(p.base.alto / 0.2) }] : []
      return { tipo: q.medida ? 'medida' : 'modelo', modelo_id: q.medida ? undefined : q.id, codigo: q.medida ? q.codigo : d ? L.codifica(d) : undefined, nombre: q.nombre, color: q.color, colores: q.medida ? q.colores : [q.color], cantidad: q.n, precio: q.centavos, costo: c, gramos: p ? p.gramos + p.base.gramos : 0, minutos: p ? Math.round((p.segundos + p.base.segundos) / 60) : 0, diseno: d, piezas }
    })
    const r = await haz(() => datos.pedidoAMano({ llave: crypto.randomUUID(), origen: f.modo === 'mano' ? 'bazar' : 'panel', cliente: { nombre: f.nombre.trim() || 'Venta de mostrador', telefono: tel.length === 10 ? tel : '0000000000' }, entrega: f.modo === 'mano' ? 'mano' : 'recoger', forma: f.forma, descuento: desc, partidas, cobrado: cobrar, entregado: f.modo === 'mano' }), f.modo === 'mano' ? `Vendida, ${pesos(cobrar)}.` : 'Ya está en los pedidos.')
    if (r === false) return
    setX([])
    setF((q) => ({ ...q, nombre: '', telefono: '', descuento: '' }))
    if (f.modo !== 'mano' && r?.id) ve('pedidos', r.id)
  }
  return (
    <div className="pantalla venta">
      <header className="tope"><h1>Venta</h1><Selector nombre="Cómo se la lleva" valor={f.modo} onCambia={pon('modo')} opciones={[['mano', 'Se la lleva hoy'], ['encargo', 'Me la encargó']]} /></header>
      <div className="modelos">{M.map((m) => <div key={m.id} className="tarjeta"><Mini d={m.diseno} w={96} h={112} /><b>{m.nombre}</b><span>{pesos(m.centavos)}{m.existencias !== null ? `, ${m.existencias} en el estante` : ''}</span><div className="tintas">{m.colores.map((c) => <button key={c} type="button" onClick={() => pone({ k: m.id + c, id: m.id, nombre: m.nombre, color: c, diseno: m.diseno, centavos: m.centavos })} aria-label={`Agregar ${m.nombre} ${b.colores.find((k) => k.id === c)?.nombre}`}><Punto c={b.colores.find((k) => k.id === c)?.plastico} /></button>)}</div></div>)}</div>
      <div className="fila"><Campo etiqueta="O pega el código de una" valor={codigo} onEscribe={setCodigo} placeholder="SK2-…" className="crece" /><Boton onClick={otro} disabled={!L.descifra(codigo)}>Agregarla</Boton></div>
      <section className="tarjeta cobro"><h2>{x.length ? 'Se lleva' : 'Toca un color para empezar'}</h2>
        {x.map((q, i) => <div key={q.k} className="linea"><Punto c={b.colores.find((c) => c.id === (q.color || q.colores[0]))?.plastico} /><span>{q.nombre}</span><div className="paso"><Boton tipo="chico" onClick={() => setX((l) => l.flatMap((k, j) => (j === i ? (k.n > 1 ? [{ ...k, n: k.n - 1 }] : []) : [k])))} aria-label="Una menos">−</Boton><b>{q.n}</b><Boton tipo="chico" onClick={() => pone(q)} aria-label="Una más">+</Boton></div><b>{pesos(q.centavos * q.n)}</b></div>)}
        {x.length > 0 && <><div className="dos"><Campo etiqueta="Nombre" valor={f.nombre} onEscribe={pon('nombre')} placeholder={f.modo === 'mano' ? 'Si quiere darlo' : ''} /><Campo etiqueta="WhatsApp" valor={f.telefono} onEscribe={pon('telefono')} inputMode="tel" ayuda={f.modo === 'mano' ? 'Con él queda como cliente.' : 'Para avisarle cuando esté.'} /></div>
          <div className="dos"><div><p className="et">Cómo paga</p><Selector nombre="Cómo paga" valor={f.forma} onCambia={pon('forma')} opciones={[['efectivo', 'Efectivo'], ['transferencia', 'Transferencia']]} /></div><Campo etiqueta="Descuento" unidad="$" inputMode="decimal" valor={f.descuento} onEscribe={pon('descuento')} /></div>
          <p className="total"><span>Total</span><b>{pesos(cobrar)}</b></p>
          <Boton tipo="pri grande" disabled={f.modo !== 'mano' && (f.telefono.replace(/\D/g, '').length < 10 || f.nombre.trim().length < 2)} onClick={vende}>{f.modo === 'mano' ? `Cobrar ${pesos(cobrar)}` : 'Guardar encargo'}</Boton></>}
      </section>
      <p className="chico">Para que la gente dibuje en tu puesto, abre la página en una tableta con <b>?kiosco</b> al final de la dirección. Se reinicia sola cuando se van.</p>
    </div>
  )
}
