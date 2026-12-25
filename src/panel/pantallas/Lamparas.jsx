/* Lámparas: lo que se vende. Con su código se ven en 3D; con un archivo de otro programa, con fotos. */
import { useRef, useState } from 'react'
import * as L from '../../../motor/index.js'
import { datos } from '../../comun/datos/panel.js'
import { fotoDe } from '../../comun/fotos.js'
import { sitio, useMesa } from '../App.jsx'
import { Lampara3D } from '../Lampara3D.jsx'
import { LaMuestra, PreciosMedida, desde } from '../Medida.jsx'
import { Boton, Cajon, Campo, Interruptor, Mini, Punto, centavos, cerca, dura, pesos } from '../piezas.jsx'

export default function Lamparas() {
  const { b, haz, ve } = useMesa()
  const [x, setX] = useState(null)
  const [medida, setMedida] = useState(false)
  return (
    <div className="pantalla">
      <header className="tope"><h1>Lámparas</h1><p>{b.modelos.filter((m) => m.activo).length} a la venta. Lo que cambies se ve en la página en cuanto lo guardas.</p><Boton tipo="pri" icono="mas" onClick={() => setX({ nuevo: true, nombre: '', dice: '', centavos: 0, colores: [], fotos: [], existencias: null, activo: true })}>Lámpara nueva</Boton></header>
      <div className="modelos">
        <button type="button" className="tarjeta de-la-gente" onClick={() => setMedida(true)}><LaMuestra w={130} h={150} /><b>Las que dibuja la gente</b><span>{desde(b.ajustes.tarifas)}</span><small>{b.ajustes.tarifas.ejemplo ? 'Son precios de ejemplo, pon los tuyos' : 'Según el tamaño'}</small></button>
        {b.modelos.map((m) => <button key={m.id} type="button" className={`tarjeta ${m.activo ? '' : 'apagada'}`} onClick={() => setX({ ...m })}>
        {m.diseno ? <Mini d={m.diseno} w={130} h={150} /> : m.fotos[0] ? <img src={fotoDe(m.fotos[0], '../')} alt="" /> : <span className="sin-foto" />}
        <b>{m.nombre}</b><span>{pesos(m.centavos)}</span><span className="puntos">{m.colores.map((c) => <Punto key={c} c={b.colores.find((k) => k.id === c)?.plastico} />)}</span>
        <small>{!m.activo ? 'No se ve en la página' : m.existencias === null ? 'Se imprime cuando la piden' : m.existencias === 0 ? 'Se acabó' : `${m.existencias} en el estante`}</small></button>)}</div>
      <Cajon abierto={medida} onCierra={() => setMedida(false)} titulo="Las que dibuja la gente" ancho={600}><div className="detalle"><h1>Las que dibuja la gente</h1><PreciosMedida /></div></Cajon>
      <Cajon abierto={!!x} onCierra={() => setX(null)} titulo="Lámpara" ancho={600}>{x && <Editor x={x} setX={setX} b={b} haz={haz} ve={ve} />}</Cajon>
    </div>
  )
}

function Editor({ x, setX, b, haz }) {
  const { imprime } = useMesa()
  const pon = (k) => (v) => setX((q) => ({ ...q, [k]: v }))
  const [mal, setMal] = useState('')
  const [codigo, setCodigo] = useState(x.codigo || '')
  const archivo = useRef()
  const d = x.diseno
  const plan = d && L.planea(L.sanea(d))
  const ponCodigo = (t) => {
    setCodigo(t)
    if (!t.trim()) return setX((q) => ({ ...q, codigo: null, diseno: null }))
    const e = L.descifra(t)
    if (!e) return setMal('Ese código no es de una lámpara, o le falta un pedazo.')
    setMal('')
    const p = L.planea(e)
    setX((q) => ({ ...q, codigo: L.codifica(e), diseno: e, gramos: +(p.gramos + p.base.gramos).toFixed(1), minutos: Math.round((p.segundos + p.base.segundos) / 60), colores: q.colores.length ? q.colores : [...new Set(e.colores)] }))
  }
  const sube = async (fs) => {
    for (const f of fs) {
      if (/\.stl$/i.test(f.name)) {
        const m = await mideSTL(f)
        const u = await datos.sube(f)
        setX((q) => ({ ...q, archivo_stl: u, gramos: q.gramos || m.gramos }))
        setMal(`Tu archivo mide ${m.x} × ${m.y} × ${m.z} mm${Math.max(m.x, m.y, m.z) > 256 ? ', no cabe en la cama' : ''}. Ponle fotos para que se vea en la página.`)
      } else if (f.type.startsWith('image/')) {
        const u = await datos.sube(f)
        setX((q) => ({ ...q, fotos: [...q.fotos, u] }))
      } else setMal('Aquí van fotos o un STL.')
    }
  }
  const guarda = async () => {
    if (x.nombre.trim().length < 2) return setMal('Falta el nombre.')
    if (!x.centavos) return setMal('Falta el precio.')
    if (!d && !x.fotos.length) return setMal('Ponle un código del taller o una foto, si no la página no tiene qué enseñar.')
    if (!x.colores.length) return setMal('Escoge en qué colores se vende.')
    const id = x.id || x.nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    const { nuevo, creado_en, ...m } = x
    if ((await haz(() => datos.modelo({ ...m, nuevo, id, orden: m.orden ?? b.modelos.length + 1 }), nuevo ? `${x.nombre} ya está en la página.` : 'Guardado, la página ya lo trae.')) !== false) setX(null)
  }
  const costo = plan && L.cuesta(plan, b.ajustes.costos)
  return (
    <div className="detalle">
      {d ? <div className="escenario"><Lampara3D d={L.sanea({ ...d, colores: [x.colores[0] || d.colores[0]] })} alto={280} zoom={1} /></div> : x.fotos[0] ? <img className="portada" src={fotoDe(x.fotos[0], '../')} alt="" /> : null}
      <h1>{x.nuevo ? 'Lámpara nueva' : x.nombre}</h1>
      {d && !x.nuevo && <div className="fila"><Boton icono="impresora" onClick={() => (setX(null), imprime({ codigo: L.codifica(L.sanea({ ...d, colores: [x.colores[0] || d.colores[0]] })), titulo: x.nombre, modelo: x.id }))}>Imprimir una</Boton></div>}
      <div className="dos"><Campo etiqueta="Nombre" valor={x.nombre} onEscribe={pon('nombre')} maxLength={60} /><Campo etiqueta="Precio" valor={x.centavos ? String(x.centavos / 100) : ''} onEscribe={(v) => pon('centavos')(centavos(v))} inputMode="decimal" unidad="$" /></div>
      <Campo etiqueta="Qué dice la página de ella" valor={x.dice} onEscribe={pon('dice')} filas={2} maxLength={200} ayuda="Una frase corta que la describa tal cual." />
      <Campo etiqueta="Código del taller" valor={codigo} onListo={ponCodigo} filas={2} placeholder="SK2-…" ayuda="Dibújala en la página, cópialo de «Mandarla» o de un pedido, y pégalo aquí. Con él se ve en 3D." />
      <div className="fila"><Boton tipo="chico" onClick={() => window.open(sitio + '#taller', '_blank', 'noopener')}>Dibujar una</Boton><Boton tipo="chico" icono="sube" onClick={() => archivo.current.click()}>Subir fotos o STL</Boton><input ref={archivo} type="file" hidden multiple accept="image/*,.stl" onChange={(e) => sube([...e.target.files])} /></div>
      {x.fotos.length > 0 && <div className="fotos">{x.fotos.map((f, i) => <span key={f}><img src={fotoDe(f, '../')} alt={`Foto ${i + 1}`} /><button type="button" onClick={() => pon('fotos')(x.fotos.filter((k) => k !== f))} aria-label="Quitar la foto">×</button></span>)}</div>}
      <fieldset><legend>En qué colores</legend><div className="chips">{b.colores.map((c) => <button key={c.id} type="button" className="chip" aria-pressed={x.colores.includes(c.id)} onClick={() => pon('colores')(x.colores.includes(c.id) ? x.colores.filter((k) => k !== c.id) : [...x.colores, c.id])}><Punto c={c.plastico} />{c.nombre}</button>)}</div></fieldset>
      <Interruptor si={x.existencias !== null} onCambia={(v) => pon('existencias')(v ? 0 : null)} ayuda="Si está apagado, se imprime cuando la piden y nunca se acaba.">Tengo hechas en el estante</Interruptor>
      {x.existencias !== null && <div className="paso"><Boton tipo="chico" onClick={() => pon('existencias')(Math.max(0, x.existencias - 1))}>−</Boton><b>{x.existencias}</b><Boton tipo="chico" onClick={() => pon('existencias')(x.existencias + 1)}>+</Boton></div>}
      <Interruptor si={x.activo} onCambia={pon('activo')}>Se ve en la página</Interruptor>
      {costo && x.centavos > 0 && <p>Hacerla cuesta cerca de {cerca(costo.total)} y tarda {dura((plan.segundos + plan.base.segundos) / 60)}. Te deja {cerca(x.centavos - costo.total)}.</p>}
      {mal && <p className="mal" role="alert">{mal}</p>}
      <div className="fila"><Boton tipo="pri" onClick={guarda}>{x.nuevo ? 'Ponerla a la venta' : 'Guardar'}</Boton><Boton onClick={() => setX(null)}>Dejarla como estaba</Boton></div>
    </div>
  )
}
/** Lo que mide y pesa un STL, sin subirlo a ningún lado. */
async function mideSTL(f) {
  const v = new DataView(await f.arrayBuffer())
  const n = v.getUint32(80, true)
  const min = [Infinity, Infinity, Infinity]
  const max = [-Infinity, -Infinity, -Infinity]
  let vol = 0
  if (84 + n * 50 === v.byteLength)
    for (let i = 0; i < n; i++) {
      const P = [0, 1, 2].map((k) => [0, 1, 2].map((e) => v.getFloat32(84 + i * 50 + 12 + k * 12 + e * 4, true)))
      for (const p of P) for (let e = 0; e < 3; e++) (min[e] = Math.min(min[e], p[e])), (max[e] = Math.max(max[e], p[e]))
      const [a, b, c] = P
      vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6
    }
  return { x: Math.round(max[0] - min[0]) || 0, y: Math.round(max[1] - min[1]) || 0, z: Math.round(max[2] - min[2]) || 0, gramos: Math.round((Math.abs(vol) / 1000) * 1.27) || null }
}
