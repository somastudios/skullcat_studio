/* La hoja de impresión. El primer clic la abre y el segundo dice que la cama está limpia y arranca. Sirve igual para un pedido,
   una del catálogo, una de la repisa o la que alguien mandó por mensaje. Nunca arranca sin ese segundo clic. */
import { useEffect, useMemo, useState } from 'react'
import * as L from '../../motor/index.js'
import { datos } from '../comun/datos/panel.js'
import { useMesa } from './App.jsx'
import { baja } from './bajar.js'
import { Boton, Cajon, Icono, Mini, Punto, Selector, dura, hora } from './piezas.jsx'

/** Lo que puede venir en un mensaje: la liga de una lámpara, su código, un folio o la liga de un pedido. */
export function lee(texto, b) {
  const t = String(texto || '').trim()
  const nombre = (/[?&]n=([^&\s]+)/.exec(t) || [])[1]
  const codigo = (/SK[12]-[0-9A-Z][0-9A-Z-]+/i.exec(t) || [])[0]?.toUpperCase().replace(/-+$/, '')
  if (codigo && L.descifra(codigo)) return { codigo, titulo: nombre ? decodeURIComponent(nombre.replace(/\+/g, ' ')).slice(0, 60) : 'La que mandaron' }
  const id = (/[0-9a-f]{8}-[0-9a-f-]{27}/i.exec(t) || [])[0]?.toLowerCase()
  const x = id && b.disenos.find((d) => d.id === id)
  if (x) return { codigo: x.codigo, titulo: x.nombre || 'Sin nombre' }
  const p = b.pedidos.find((q) => (id && q.token === id) || (/^SK-\d+$/i.test(t) && q.folio === t.toUpperCase()))
  return p ? { pedido: p } : null
}

/** De lo que sea a lo mismo: qué lámpara, qué piezas faltan y de quién es. */
function junta(de, b) {
  if (de.pieza || de.pedido) {
    const p = de.pedido || de.pieza.pedido
    const x = de.pieza?.partida || p.partidas.find((q) => q.piezas.some((z) => z.estado === 'en_cola')) || p.partidas[0]
    const suyas = p ? x.piezas : b.sueltas.filter((z) => z.lote === de.pieza.lote)
    return { titulo: x.nombre, codigo: x.codigo, folio: p?.folio, pedido: p, piezas: suyas.filter((z) => z.estado === 'en_cola'), una: de.pieza?.id }
  }
  return { titulo: de.titulo, codigo: de.codigo, modelo: de.modelo, piezas: L.partida(L.descifra(de.codigo), b.ajustes.costos).piezas }
}
const corto = (n) => n.replace(/ \(.*/, '')

export function HojaImprime({ de, onCierra }) {
  return <Cajon abierto={!!de} onCierra={onCierra} titulo="Imprimir" ancho={520}>{de && <Hoja de={de} onCierra={onCierra} />}</Cajon>
}
function Hoja({ de, onCierra }) {
  const { b, cola: C, haz, ve, di } = useMesa()
  const X = useMemo(() => junta(de, b), [de, b])
  const [n, setN] = useState(() => Math.max(0, X.piezas.findIndex((z) => z.id === X.una)))
  const z = X.piezas[Math.min(n, X.piezas.length - 1)]
  const d = useMemo(() => X.codigo && L.descifra(X.codigo), [X.codigo])
  const esBase = z && /^Base/.test(z.nombre)
  const varios = z?.colores.length > 1
  // ── Con qué rollo ──
  const puestos = b.rollos.filter((r) => r.activo && r.ranura).sort((x, y) => x.ranura - y.ranura)
  const sirven = !z ? [] : esBase ? puestos : b.rollos.filter((r) => r.activo && z.colores.includes(r.color_id)).sort((x, y) => !!y.ranura - !!x.ranura || y.quedan - x.quedan)
  const alcanzan = sirven.filter((r) => r.quedan >= z.gramos)
  const mejor = esBase ? alcanzan.find((r) => String(r.id) === localStorage.getItem('sk-rollo-base')) : alcanzan[0]
  const [rollo, setRollo] = useState(undefined)
  const [lugar, setLugar] = useState(null) // en qué ranura se acaba de poner, si no estaba
  useEffect(() => (setRollo(undefined), setLugar(null)), [n])
  const r = rollo === undefined ? mejor : b.rollos.find((q) => q.id === rollo)
  const hayRanuras = puestos.length > 0 || b.puentes?.[0]?.estado?.rollos?.length > 0
  const donde = !varios && r && !r.ranura && hayRanuras // ese rollo no está en la impresora: hay que ponerlo y decir dónde
  const faltan = varios ? z.colores.filter((c) => !puestos.some((q) => q.color_id === c)) : []
  // ── La impresora ──
  const puente = b.puentes?.[0]
  const vivo = puente?.visto_en && Date.now() - new Date(puente.visto_en) < 12e4
  const como = puente?.estado?.como
  const lejos = vivo && como === 'sin conexión'
  const ocupada = C.viva && C.viva.id !== z?.id
  const directo = d && L.directo(d, z?.nombre)
  if (!z) return <div className="detalle"><h1>{X.titulo}</h1><p>Ya no le falta nada por imprimir.</p><Boton onClick={onCierra}>Cerrar</Boton></div>
  const manda = async (x) => {
    if (donde && lugar && !x.forma && (await haz(() => datos.rollo({ id: r.id, ranura: lugar }))) === false) return
    const que = X.piezas[0].id ? { pieza: z.id } : { codigo: X.codigo, titulo: X.titulo, modelo: X.modelo, piezas: [z, ...X.piezas.filter((q) => q !== z)] }
    const q = await haz(() => datos.imprimeYa({ ...que, rollo: varios ? null : r?.id || null, ...x }))
    if (q === false) return
    if (esBase && r) localStorage.setItem('sk-rollo-base', r.id)
    di(x.forma ? `${X.titulo} ya está en la cola.` : q.puente ? `Va ${corto(z.nombre).toLowerCase()} de ${X.titulo}. Empieza en un momento.` : `Apuntado, ${corto(z.nombre).toLowerCase()} de ${X.titulo} se está imprimiendo.`)
    onCierra()
    ve('cola')
  }
  const archivo = (que) => baja(que, { codigo: X.codigo, titulo: X.titulo, folio: X.folio, pieza: z.nombre, material: r?.material, extra: X.pedido ? `Para ${X.pedido.regalo?.para || X.pedido.cliente.nombre}.` : '' }).catch((e) => di(e.message, true))
  const siguen = X.piezas.filter((q) => q !== z)
  const color = (id) => b.colores.find((c) => c.id === id)
  return (
    <div className="detalle hoja-imprime">
      <div className="que-va"><Mini codigo={X.codigo} w={92} h={112} /><div><h1>{X.titulo}</h1><p>{corto(z.nombre)}, {dura(z.minutos)} y {Math.round(z.gramos)} g.{siguen.length ? ` Luego ${siguen.length === 1 ? `sigue ${/^Base/.test(siguen[0].nombre) ? 'la base' : corto(siguen[0].nombre).toLowerCase()}, ${dura(siguen[0].minutos)}` : `siguen ${siguen.length} piezas`}.` : ''}</p>{X.folio && <p className="chico">{X.folio}, {X.pedido.cliente.nombre}</p>}</div></div>
      {X.piezas.length > 1 && <Selector nombre="Cuál sale primero" valor={X.piezas.indexOf(z)} onCambia={setN} opciones={X.piezas.map((q, i) => [i, q.nombre.replace(/ de /, '/')])} />}

      <section><h2>{varios ? 'Los rollos' : 'Con qué rollo'}</h2>
        {varios ? <ul className="ranuras-de">{z.colores.map((c) => { const q = puestos.find((k) => k.color_id === c); return <li key={c}><Punto c={color(c)?.plastico} />{color(c)?.nombre}<small className={q ? '' : 'mal'}>{q ? `ranura ${q.ranura}` : 'no está puesto'}</small></li> })}</ul>
          : <div className="chips">{sirven.map((q) => <button key={q.id} type="button" className="chip" aria-pressed={r?.id === q.id} disabled={q.quedan < z.gramos} onClick={() => (setRollo(q.id), setLugar(null))}><Punto c={color(q.color_id)?.plastico} />{color(q.color_id)?.nombre}<small>{q.ranura ? `ranura ${q.ranura}, ` : ''}{Math.round(q.quedan)} g</small></button>)}
            <button type="button" className="chip" aria-pressed={!r} onClick={() => setRollo(null)}>El que traiga puesto</button></div>}
        {varios && faltan.length > 0 && <p className="mal">Pon {faltan.map((c) => color(c)?.nombre.toLowerCase()).join(' y ')} en la impresora y dilo en <button type="button" className="liga" onClick={() => (onCierra(), ve('filamento'))}>Filamento</button>.</p>}
        {donde && !ocupada && <div className="donde"><p>El {color(r.color_id)?.nombre.toLowerCase()} no está en la impresora. Ponlo y di en qué ranura quedó.</p><div className="chips">{[1, 2, 3, 4].map((k) => { const q = puestos.find((w) => w.ranura === k); return <button key={k} type="button" className="chip" aria-pressed={lugar === k} onClick={() => setLugar(k)}>{q && <Punto c={color(q.color_id)?.plastico} />}Ranura {k}</button> })}</div></div>}
      </section>

      {ocupada ? <section className="arranca"><p>La impresora trae {C.viva.partida.nombre}. Acaba a las {hora(new Date(new Date(C.viva.empezo_en).getTime() + C.viva.minutos * 6e4))}.</p>{!X.pedido || !['en_cola', 'imprimiendo', 'acabados'].includes(X.pedido.estado) ? <Boton tipo="pri grande" onClick={() => manda({ forma: true })}>Ponerla en la cola</Boton> : <p>Ya está formada, sale en cuanto se desocupe.</p>}</section>
        : vivo && !lejos ? <section className="arranca"><Boton tipo="pri grande" icono="impresora" disabled={faltan.length > 0 || (donde && !lugar)} onClick={() => manda({ cama_limpia: true })}>La cama está limpia, imprímela</Boton><p className="chico">Quédate a ver la primera capa. Si algo sale mal, aquí mismo la detienes.</p></section>
        : <section className="arranca"><p>{lejos ? `La computadora del estudio contesta, pero no encuentra la impresora. ${puente.estado.dice || ''}` : puente?.visto_en ? 'La computadora del estudio está apagada. Préndela y desde aquí sale con un botón.' : 'Todavía no está conectada la impresora. Se hace una vez y desde entonces sale con un botón.'}</p>
          <div className="fila">{!puente?.visto_en && <Boton tipo="pri" icono="impresora" onClick={() => (onCierra(), ve('ajustes', 'impresora'))}>Conectar la impresora</Boton>}{directo && <Boton tipo={puente?.visto_en ? 'pri' : ''} icono="baja" onClick={() => archivo('impresora')}>Bajarla para la USB</Boton>}<Boton onClick={() => manda({ cama_limpia: true })}>Ya la puse yo</Boton></div></section>}

      {d && <details className="bajas"><summary><Icono n="baja" t={20} />Bajar los archivos</summary>
        <div className="fila"><Boton tipo="chico" disabled={!directo} onClick={() => archivo('impresora')}>Para la impresora</Boton><Boton tipo="chico" onClick={() => archivo('stl')}>STL</Boton><Boton tipo="chico" onClick={() => archivo('3mf')}>3MF</Boton><Boton tipo="chico" onClick={() => archivo('todo')}>Todo junto</Boton></div>
        <p className="chico">{directo ? 'El de la impresora va directo, en una USB. Los otros se abren en ElegooSlicer o en cualquier programa de 3D.' : 'Esta sale en varias piezas: ábrela en ElegooSlicer.'}</p></details>}
    </div>
  )
}
