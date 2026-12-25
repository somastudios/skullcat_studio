/* El gato y la repisa: lo que la gente hizo público. Primero lo reportado, luego lo nuevo. */
import { useState } from 'react'
import * as L from '../../../motor/index.js'
import { datos } from '../../comun/datos/panel.js'
import { sitio, useMesa } from '../App.jsx'
import { Lampara3D } from '../Lampara3D.jsx'
import { Boton, Cajon, Campo, Mini, Selector, Vacio, cuando } from '../piezas.jsx'

export default function Gato() {
  const { b, haz, dueno, imprime } = useMesa()
  const D = b.disenos.filter((d) => d.puesto || d.publico)
  const [luces, nuestras, repisa] = [D.filter((d) => d.puesto && d.visible).length, D.filter((d) => d.puesto && d.del_estudio).length, D.filter((d) => d.visible && !d.del_estudio).length]
  const porVer = D.filter((d) => !d.revisado).sort((x, y) => y.reportes - x.reportes)
  const [v, setV] = useState(porVer.length ? 'nuevas' : 'todas')
  const [id, setId] = useState(null)
  const l = v === 'nuevas' ? porVer : v === 'ocultas' ? D.filter((d) => !d.visible) : v === 'queridas' ? [...D].filter((d) => d.visible).sort((x, y) => y.gustos - x.gustos).slice(0, 40) : [...D].sort((x, y) => (x.creado_en < y.creado_en ? 1 : -1))
  const x = D.find((d) => d.id === id)
  const pedidas = (d) => b.pedidos.filter((p) => p.estado !== 'cancelado').flatMap((p) => p.partidas).filter((q) => q.diseno_id === d.id).length
  const g = b.ajustes.gato || {}
  return (
    <div className="pantalla">
      <header className="tope"><h1>El gato</h1><p>{luces} luces prendidas de 729, {nuestras} son del estudio. {repisa ? `En la repisa hay ${repisa} ${repisa === 1 ? 'lámpara' : 'lámparas'} de la gente.` : 'La repisa espera a la primera de la gente.'}</p><Selector nombre="Cuáles ver" valor={v} onCambia={setV} opciones={[['nuevas', `Por ver${porVer.length ? ` (${porVer.length})` : ''}`], ['queridas', 'Queridas'], ['todas', 'Todas'], ['ocultas', 'Ocultas']]} /></header>
      {l.length ? <div className="modelos">{l.map((d) => <button key={d.id} type="button" className={`tarjeta ${d.visible ? '' : 'apagada'} ${d.reportes ? 'urge' : ''}`} onClick={() => setId(d.id)}><Mini codigo={d.codigo} w={110} h={128} /><b>{d.nombre || 'Sin nombre'}</b><span>{d.autor || 'Sin apodo'}</span><small>{d.reportes ? `${d.reportes} ${d.reportes === 1 ? 'reporte' : 'reportes'}` : d.gustos ? `${d.gustos} me gusta` : cuando(d.creado_en)}</small></button>)}</div> : <Vacio>{v === 'nuevas' ? 'Ya viste todas. Las que ponga la gente van a caer aquí.' : 'Aquí no hay ninguna.'}</Vacio>}
      <section className="tarjeta"><h2>Si alguien pide la de otra persona</h2><p>Quien la dibujó puede ganarse un crédito para su siguiente lámpara. Si lo dejas en cero, no se promete nada.</p><Campo etiqueta="Crédito" unidad="%" inputMode="numeric" disabled={!dueno} valor={String(g.credito_pct ?? 0)} onListo={(t) => haz(() => datos.ajusta('gato', { ...g, credito_pct: Math.min(50, Math.max(0, parseInt(t) || 0)) }), 'Guardado.')} /></section>
      <Cajon abierto={!!x} onCierra={() => setId(null)} titulo="Lámpara de la gente">{x && <div className="detalle"><div className="escenario"><Lampara3D codigo={x.codigo} alto={320} /></div><h1>{x.nombre || 'Sin nombre'}</h1><p>{x.autor ? `De ${x.autor}` : 'Sin apodo'}, {cuando(x.creado_en)}. {x.gustos} me gusta{pedidas(x) ? `, la han pedido ${pedidas(x)}` : ''}. {x.puesto ? `Es la luz ${x.puesto} del Skullcat.` : 'Está en la repisa, su luz se prende cuando alguien se la lleve.'}</p>{x.dedicatoria && <blockquote>{x.dedicatoria}</blockquote>}{x.reportes > 0 && <p className="mal">{x.reportes === 1 ? 'Alguien la reportó' : `La reportaron ${x.reportes} personas`}. Revisa el nombre y la dedicatoria.</p>}
        <div className="fila">{x.revisado && x.visible ? null : <Boton tipo="pri" onClick={async () => (await haz(() => datos.modera(x.id, { visible: true, revisado: true }), 'Se queda en la página.')) !== false && setId(null)}>Está bien</Boton>}{x.visible ? <Boton tipo="peligro" onClick={async () => (await haz(() => datos.modera(x.id, { visible: false, revisado: true }), 'Ya no se ve en la página.')) !== false && setId(null)}>Quitarla de la página</Boton> : <Boton onClick={() => haz(() => datos.modera(x.id, { visible: true, revisado: true }), 'Ya se ve otra vez.')}>Volver a ponerla</Boton>}
          <Boton icono="impresora" onClick={() => (setId(null), imprime({ codigo: x.codigo, titulo: x.nombre || 'Sin nombre' }))}>Imprimir</Boton><Boton onClick={() => window.open(`${sitio}?l=${x.id}${b.demo ? '&ejemplo' : ''}`, '_blank', 'noopener')}>Verla en la página</Boton></div>
        <p className="chico">{L.planea(L.descifra(x.codigo)).piezas.length} {L.planea(L.descifra(x.codigo)).piezas.length === 1 ? 'pieza' : 'piezas'}, {Math.round(L.planea(L.descifra(x.codigo)).gramos)} g.</p></div>}</Cajon>
    </div>
  )
}
