/* La impresora: qué sigue, con qué rollo y a qué hora acaba */
import { datos } from '../../comun/datos/panel.js'
import { useMesa } from '../App.jsx'
import { useAcciones } from '../acciones.js'
import { ranurasRaras } from '../logica.js'
import { Boton, Icono, Medidor, Mini, Rollo, Tinta, Vacio, cuando, dia, dura, hora } from '../piezas.jsx'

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
      <section className="tarjeta ranuras"><h2>Lo que trae puesto</h2><div>{ranuras.map((r, i) => <button key={i} type="button" onClick={() => ve('filamento')} className={r ? '' : 'sin'}><Rollo c={r && b.colores.find((c) => c.id === r.color_id)?.plastico} l={r ? r.quedan / r.gramos : 0} /><b>{r ? b.colores.find((c) => c.id === r.color_id)?.nombre : 'Vacía'}</b><small>{r ? `${Math.round(r.quedan)} g` : `Ranura ${i + 1}`}</small></button>)}</div>
        {falta && <p>{sobra !== undefined ? `Si cambias ${sobra ? `el ${b.colores.find((c) => c.id === sobra.color_id)?.nombre.toLowerCase()}` : 'la vacía'} por ${falta.colores.map((c) => b.colores.find((k) => k.id === c)?.nombre.toLowerCase()).join(' y ')}, salen ${falta.piezas.length === 1 ? 'una pieza más' : `${falta.piezas.length} piezas más`} sin parar.` : 'Los cuatro rollos puestos se van a usar.'}</p>}
        {vivo && ranurasRaras(b).map((r) => <p key={r.ranura} className="mal">{r.dice} <button type="button" className="liga" onClick={() => ve('filamento')}>Corregir</button></p>)}
        <p className="chico">{puente ? vivo ? `La computadora del estudio contesta. ${puente.estado?.boquilla ? `Boquilla a ${Math.round(puente.estado.boquilla)}°, cama a ${Math.round(puente.estado.cama || 0)}°.` : ''}` : `La computadora del estudio no contesta desde ${puente.visto_en ? cuando(puente.visto_en) : 'que la diste de alta'}.` : 'Las piezas se mandan a mano. Si conectas la computadora del estudio en Ajustes, el botón las manda solo.'}</p></section>
      {C.viva && <section className="tarjeta ahora"><Mini codigo={C.viva.partida.codigo} w={64} h={76} /><div><h2>Se está imprimiendo {C.viva.partida.nombre}</h2><p>{C.viva.nombre}, capa {C.viva.capa.toLocaleString('es-MX')} de {C.viva.capas.toLocaleString('es-MX')}</p><Medidor de={C.viva.capa} total={C.viva.capas || 1} tono="luz" /></div><div className="fila"><Boton tipo="pri" onClick={() => A.termina(C.viva)}>Ya salió</Boton><Boton onClick={() => A.falla(C.viva)}>Falló</Boton>{vivo && <Boton tipo="peligro" onClick={() => haz(() => datos.ordena(C.viva.id, 'detener'), 'Le pedimos que se detenga.')}>Detener</Boton>}</div></section>}
      {C.grupos.map((g, i) => <section key={g.clave} className="grupo"><h2>{g.colores.map((c) => <Tinta key={c} b={b} id={c} />)}<span>{Math.round(g.gramos)} g, {dura(g.minutos)}{g.puesto ? '' : ', hay que poner el rollo'}</span></h2>
        <ol>{g.piezas.map((z, j) => <li key={z.id}><button type="button" className="cual" onClick={() => ve('pedidos', z.pedido.id)} aria-label={`Abrir ${z.pedido.folio}`}><Mini codigo={z.partida.codigo} w={44} h={52} /></button><span className="n"><b>{z.partida.nombre}</b><small>{z.nombre}, {dura(z.minutos)}. {z.pedido.folio}, {z.pedido.cliente.nombre.split(' ')[0]}</small></span><time>{hora(z.empieza)}<small>{dia(z.empieza)}</small></time><Boton tipo={!C.viva && !i && !j ? 'pri chico' : 'chico'} disabled={!!C.viva} onClick={() => A.empieza(z)}>Empezar</Boton></li>)}</ol></section>)}
      {!C.piezas.length && !C.viva && <Vacio accion={<Boton onClick={() => ve('contenido')}>Ver propuestas</Boton>}>La impresora está desocupada. Podrías sacar la lámpara de la semana.</Vacio>}
      {b.ordenes?.filter((o) => o.estado === 'error').slice(0, 2).map((o) => <p key={o.id} className="mal"><Icono n="impresora" t={18} /> {o.dice || 'La impresora no pudo con una pieza.'}</p>)}
    </div>
  )
}
