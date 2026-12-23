/* Contenido: el taller propone, tú escoges, y sale la historia armada */
import { useMemo, useState } from 'react'
import * as L from '../../../motor/index.js'
import { datos } from '../../comun/datos/panel.js'
import { ligaDesde } from '../../comun/ligas.js'
import { sitio, useMesa } from '../App.jsx'
import { Lampara3D } from '../Lampara3D.jsx'
import { propuestas } from '../logica.js'
import { Boton, Campo, Medidor, Mini, Selector, dura, guarda, pesos } from '../piezas.jsx'

const semanaDe = (t = new Date()) => Math.floor((t - new Date(t.getFullYear(), 0, 1)) / 6048e5) + t.getFullYear() * 53
export default function Contenido() {
  const { b, haz, di, ve } = useMesa()
  const [de, setDe] = useState('hoy')
  const [vuelta, setVuelta] = useState(0)
  const [cual, setCual] = useState(0)
  const [t, setT] = useState({})
  const [va, setVa] = useState(null)
  const dom = sitio.replace(/^https?:\/\//, '').replace(/\/$/, '')
  const lista = useMemo(() => de === 'hoy' ? [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const f = L.fechaDe(Date.now() + i * 864e5)
      const d = L.laDe(f, b.colores.filter((c) => c.activo).map((c) => c.id))
      return { k: 'h' + f, d, dia: i, nombre: i ? `La del ${L.diaDe(f)}` : 'La de hoy', baja: i ? 'Solo va a existir ese día.' : 'El taller la inventó hoy y mañana ya es otra.', centavos: L.precio(d, b.ajustes.tarifas).centavos }
    })
    : de === 'propuestas' ? propuestas(semanaDe() + vuelta * 1000).map((p, i) => ({ k: 'p' + p.semilla, d: p.d, nombre: '', baja: '' }))
    : de === 'catalogo' ? b.modelos.filter((m) => m.diseno).map((m) => ({ k: m.id, d: L.sanea({ ...m.diseno, colores: [m.colores[0] || 'naranja'] }), nombre: m.nombre, baja: m.dice, centavos: m.centavos }))
      : b.pedidos.filter((p) => ['listo', 'en_camino', 'entregado'].includes(p.estado)).flatMap((p) => p.partidas).filter((x) => x.tipo === 'medida').slice(0, 12).map((x) => ({ k: 'x' + x.id, d: L.descifra(x.codigo), nombre: x.nombre, baja: 'La dibujó alguien en su celular.' })), [de, vuelta, b])
  const x = lista[Math.min(cual, lista.length - 1)]
  const plan = x && L.planea(x.d)
  const p = x && L.precio(x.d, b.ajustes.tarifas)
  const titulo = t.titulo ?? (x?.nombre || 'La lámpara de la semana')
  const abajo = t.abajo ?? (x?.dia === 0 ? 'Mañana ya es otra.' : x?.centavos ? `${pesos(x.centavos)}, a todo México.` : 'Dibuja la tuya con el dedo.')
  const pie = x && `${titulo}. ${x.baja || `Tarda ${dura(plan.segundos / 60)} en imprimirse, capa por capa.`}\n\nDibuja la tuya con el dedo en ${dom} y te la hacemos.\n\nCiudad Guzmán, Jalisco. Enviamos a todo México.`
  const hace = async (que) => {
    const { historia } = await import('../historia.js')
    let h
    try {
      setVa({ que, p: 0 })
      h = await historia(x.d, { titulo, abajo })
      if (que === 'foto') (guarda('historia.jpg', await h.foto()), x.dia === 0 && localStorage.setItem('sk-historia', L.fechaDe()))
      else {
        const r = await h.video((q) => setVa({ que, p: q }))
        guarda(`historia.${r.ext}`, r.blob)
        if (x.dia === 0) localStorage.setItem('sk-historia', L.fechaDe())
        if (r.ext === 'webm') di('Salió en WebM. Si Instagram no la acepta, grábala desde Chrome actualizado o Safari.')
      }
    } catch (e) {
      di(e.message, true)
    } finally {
      h?.cierra()
      setVa(null)
    }
  }
  return (
    <div className="pantalla">
      <header className="tope"><h1>Contenido</h1><p>Escoge una lámpara y sale la historia lista para subir.</p><Selector nombre="De dónde" valor={de} onCambia={(v) => (setDe(v), setCual(0), setT({}))} opciones={[['hoy', 'La de hoy'], ['propuestas', 'Propuestas'], ['catalogo', 'En venta'], ['hechas', 'Ya hechas']]} /></header>
      {de === 'hoy' && <p className="lee">La página inventa una distinta cada día y se la enseña a quien no sabe qué dibujar. Aquí están la de hoy y las que siguen, por si quieres adelantar tus historias.</p>}
      {de === 'propuestas' && <p className="lee">El taller inventó estas diez para esta semana. Todas se pueden imprimir. {vuelta > 0 && 'Van otras diez.'}</p>}
      <div className="contenido">
        <div className="pantallita">{x ? <><Lampara3D d={x.d} alto={520} zoom={1.02} y={-0.03} /><div className="encima"><b>{titulo}</b><span>{abajo}</span></div></> : <p>Aquí todavía no hay ninguna.</p>}</div>
        <div className="mandos">
          <div className="tira">{lista.map((q, i) => <button key={q.k} type="button" aria-pressed={i === cual} onClick={() => (setCual(i), setT({}))} aria-label={q.nombre || `Propuesta ${i + 1}`}><Mini d={q.d} w={58} h={70} /></button>)}</div>
          {x && <><p>{plan.piezas.length === 1 ? 'Sale en una pieza' : `Se arma en ${plan.piezas.length} piezas`}, {dura(plan.segundos / 60)}, {Math.round(plan.gramos)} g. A la medida costaría {pesos(p.centavos)}.</p>
            <Campo etiqueta="Lo grande" valor={titulo} onEscribe={(v) => setT((q) => ({ ...q, titulo: v }))} maxLength={40} /><Campo etiqueta="Lo chico" valor={abajo} onEscribe={(v) => setT((q) => ({ ...q, abajo: v }))} maxLength={70} />
            {va ? <div className="grabando"><p>{va.que === 'foto' ? 'Tomando la foto…' : 'Haciendo el video, tarda unos segundos. No cierres esta pestaña.'}</p><Medidor de={va.p} total={1} tono="luz" /></div> : <div className="fila"><Boton tipo="pri" icono="baja" onClick={() => hace('video')}>Video para historia</Boton><Boton icono="baja" onClick={() => hace('foto')}>Foto</Boton></div>}
            <Campo etiqueta="El texto de la publicación" filas={6} valor={pie} readOnly /><div className="fila"><Boton tipo="chico" icono="copia" onClick={() => navigator.clipboard.writeText(pie).then(() => di('Texto copiado.'))}>Copiar texto</Boton><Boton tipo="chico" icono="copia" onClick={() => navigator.clipboard.writeText(ligaDesde('historia', sitio)).then(() => di('Pégala en el sticker de enlace, y en Dinero vas a ver cuántos llegaron.'))}>Liga para el sticker</Boton>
              {de === 'propuestas' && <><Boton tipo="chico" onClick={() => haz(() => datos.modelo({ nuevo: true, id: `semana-${Date.now().toString(36)}`, nombre: titulo, dice: 'La lámpara de la semana.', codigo: L.codifica(x.d), diseno: x.d, centavos: p.centavos, colores: [...new Set(x.d.colores)].slice(0, 1), fotos: [], existencias: null, activo: false, orden: b.modelos.length + 1 }), 'Quedó en Lámparas, apagada hasta que la prendas.').then((r) => r !== false && ve('lamparas'))}>Venderla</Boton><Boton tipo="chico" onClick={() => haz(() => datos.publicaDelEstudio({ codigo: L.codifica(x.d), diseno: x.d, nombre: titulo.slice(0, 24) }), 'Ya prende una luz del gato.')}>Ponerla en el gato</Boton><Boton tipo="chico" onClick={() => (setVuelta(vuelta + 1), setCual(0), setT({}))}>Otras diez</Boton></>}</div></>}
        </div>
      </div>
    </div>
  )
}
