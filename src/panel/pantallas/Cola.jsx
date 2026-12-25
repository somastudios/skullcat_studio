/* La impresora: qué sigue, con qué rollo y a qué hora acaba. Y por donde entra lo que no es de ningún pedido */
import { useState } from 'react'
import { datos } from '../../comun/datos/panel.js'
import { useMesa } from '../App.jsx'
import { useAcciones } from '../acciones.js'
import { lee } from '../Imprime.jsx'
import { ranurasRaras } from '../logica.js'
import { Boton, Icono, Medidor, Mini, Rollo, Tinta, Vacio, cuando, dia, dura, hora } from '../piezas.jsx'

/** Cualquier lámpara: se pega la liga que mandaron, su código o un folio, y sale. */
function LoQueSea() {
  const { b, imprime, ve } = useMesa()
  const [t, setT] = useState('')
  const [mal, setMal] = useState(false)
  const abre = (texto) => {
    const x = lee(texto, b)
    setMal(!x && texto.trim().length > 0)
    if (!x) return
    setT('')
    x.pedido && !x.pedido.partidas.some((q) => q.piezas.some((z) => z.estado === 'en_cola')) ? ve('pedidos', x.pedido.id) : imprime(x)
  }
  return (
    <form className="tarjeta lo-que-sea" onSubmit={(e) => (e.preventDefault(), abre(t))}>
      <label htmlFor="lo-que-sea"><b>Imprimir cualquier otra</b><small>Pega la liga que te mandaron, su código o un folio.</small></label>
      <div className="hundido"><input id="lo-que-sea" value={t} autoComplete="off" spellCheck={false} placeholder="SK2-… o la liga" aria-describedby={mal ? 'lqs-mal' : undefined} onChange={(e) => (setT(e.target.value), setMal(false))} onPaste={(e) => { const p = e.clipboardData.getData('text'); if (lee(p, b)) (e.preventDefault(), abre(p)) }} /></div>
      <button type="submit" className="b">Abrir</button>
      {mal && <p className="mal" id="lqs-mal" role="alert">Eso no es de una lámpara, o le falta un pedazo.</p>}
    </form>
  )
}

export function Cola() {
  const { b, cola: C, ve, haz } = useMesa()
  const A = useAcciones()
  const ranuras = [1, 2, 3, 4].map((n) => b.rollos.find((r) => r.ranura === n && r.activo))
  const puente = b.puentes?.[0]
  const vivo = puente?.visto_en && Date.now() - new Date(puente.visto_en) < 12e4
  // qué rollo conviene poner: el del grupo más pesado que no está puesto, en lugar del que nadie pide
  const pedidos = new Set(C.piezas.flatMap((z) => z.colores))
  const falta = C.grupos.find((g) => !g.puesto && !g.colores.includes('base'))
  const sobra = falta && ranuras.find((r) => !r || !pedidos.has(r.color_id))
  return (
    <div className="pantalla">
      <header className="tope"><h1>Impresora</h1><p>{C.piezas.length ? `${C.piezas.length} ${C.piezas.length === 1 ? 'pieza' : 'piezas'}, ${dura(C.minutos)}. Acaba ${dia(C.acaba)} a las ${hora(C.acaba)}.` : 'No hay nada en la cola.'}</p></header>
      <LoQueSea />
      <section className="tarjeta ranuras"><h2>Lo que trae puesto</h2><div>{ranuras.map((r, i) => <button key={i} type="button" onClick={() => ve('filamento')} className={r ? '' : 'sin'}><Rollo c={r && b.colores.find((c) => c.id === r.color_id)?.plastico} l={r ? r.quedan / r.gramos : 0} /><b>{r ? b.colores.find((c) => c.id === r.color_id)?.nombre : 'Vacía'}</b><small>{r ? `${Math.round(r.quedan)} g` : `Ranura ${i + 1}`}</small></button>)}</div>
        {falta && <p>{sobra !== undefined ? `Si cambias ${sobra ? `el ${b.colores.find((c) => c.id === sobra.color_id)?.nombre.toLowerCase()}` : 'la vacía'} por ${falta.colores.map((c) => b.colores.find((k) => k.id === c)?.nombre.toLowerCase()).join(' y ')}, salen ${falta.piezas.length === 1 ? 'una pieza más' : `${falta.piezas.length} piezas más`} sin parar.` : 'Los cuatro rollos puestos se van a usar.'}</p>}
        {vivo && ranurasRaras(b).map((r) => <p key={r.ranura} className="mal">{r.dice} <button type="button" className="liga" onClick={() => ve('filamento')}>Corregir</button></p>)}
        <p className="chico">{puente ? vivo ? `La computadora del estudio contesta. ${puente.estado?.boquilla ? `Boquilla a ${Math.round(puente.estado.boquilla)}°, cama a ${Math.round(puente.estado.cama || 0)}°.` : ''}` : `La computadora del estudio no contesta desde ${puente.visto_en ? cuando(puente.visto_en) : 'que la diste de alta'}.` : 'Todavía no está conectada: cada pieza se manda a mano.'} {!vivo && <button type="button" className="liga" onClick={() => ve('ajustes', 'impresora')}>Conectar la impresora</button>}</p></section>
      {C.viva && <section className="tarjeta ahora"><Mini codigo={C.viva.partida.codigo} w={64} h={76} /><div><h2>Se está imprimiendo {C.viva.partida.nombre}</h2><p>{C.viva.nombre}, capa {C.viva.capa.toLocaleString('es-MX')} de {C.viva.capas.toLocaleString('es-MX')}</p><Medidor de={C.viva.capa} total={C.viva.capas || 1} tono="luz" /></div><div className="fila"><Boton tipo="pri" onClick={() => A.termina(C.viva)}>Ya salió</Boton><Boton onClick={() => A.falla(C.viva)}>Falló</Boton>{vivo && <Boton tipo="peligro" onClick={() => haz(() => datos.ordena(C.viva.id, 'detener'), 'Le pedimos que se detenga.')}>Detener</Boton>}</div></section>}
      {C.grupos.map((g, i) => <section key={g.clave} className="grupo"><h2>{g.colores.map((c) => <Tinta key={c} b={b} id={c} />)}<span>{Math.round(g.gramos)} g, {dura(g.minutos)}{g.puesto ? '' : ', hay que poner el rollo'}</span></h2>
        <ol>{g.piezas.map((z, j) => <li key={z.id}><button type="button" className="cual" onClick={() => (z.pedido ? ve('pedidos', z.pedido.id) : A.empieza(z))} aria-label={z.pedido ? `Abrir ${z.pedido.folio}` : `Imprimir ${z.partida.nombre}`}><Mini codigo={z.partida.codigo} w={44} h={52} /></button><span className="n"><b>{z.partida.nombre}</b><small>{z.nombre}, {dura(z.minutos)}. {z.pedido ? `${z.pedido.folio}, ${z.pedido.cliente.nombre.split(' ')[0]}` : 'Sin pedido'}</small></span><time>{hora(z.empieza)}<small>{dia(z.empieza)}</small></time><Boton tipo={!C.viva && !i && !j ? 'pri chico' : 'chico'} disabled={!!C.viva} onClick={() => A.empieza(z)}>Imprimir</Boton>{!z.pedido && <button type="button" className="redondo" aria-label={`Quitar ${z.partida.nombre} de la cola`} onClick={() => haz(() => datos.quitaSuelta(z.id), 'Ya no está en la cola.')}><Icono n="cierra" t={18} /></button>}</li>)}</ol></section>)}
      {!C.piezas.length && !C.viva && <Vacio accion={<Boton onClick={() => ve('contenido')}>Ver propuestas</Boton>}>La impresora está desocupada. Podrías sacar la lámpara de la semana.</Vacio>}
      {b.ordenes?.filter((o) => o.estado === 'error').slice(0, 2).map((o) => <p key={o.id} className="mal"><Icono n="impresora" t={18} /> {o.dice || 'La impresora no pudo con una pieza.'}</p>)}
    </div>
  )
}
