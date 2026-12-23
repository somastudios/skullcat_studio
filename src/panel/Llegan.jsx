/* De dónde llegan: qué lugar trae gente, cuántos dibujan y cuántos piden. Y una liga con su letrero para cada lugar nuevo. */
import { useEffect, useState } from 'react'
import { datos } from '../comun/datos/panel.js'
import { ligaDesde } from '../comun/ligas.js'
import { sitio, useMesa } from './App.jsx'
import { deDonde, lecturaDeLlegada } from './logica.js'
import { codigoQR, letrero } from './letrero.js'
import { Boton, Cajon, guarda, pesos } from './piezas.jsx'

const claveDe = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40).replace(/-$/, '')
const dia = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function Llegan({ desde }) {
  const { b, haz, pregunta, di } = useMesa()
  const [V, setV] = useState(null) // { k: desde cuándo, v: lo contado }
  const [abre, setAbre] = useState(null)
  const k = dia(desde)
  useEffect(() => {
    let vivo = true
    datos.afluencia(k).then((v) => vivo && setV({ k, v: v || {} }), (e) => vivo && setV((antes) => antes || { k, v: {}, mal: e.message }))
    return () => void (vivo = false)
  }, [k, b])
  const { filas, total, mayor } = deDonde(b, desde, V?.v || {})
  const listo = V?.k === k
  const nueva = () => pregunta({
    titulo: 'Una liga para cada lugar', dice: 'Un café, un bazar, un volante. Cada uno con la suya, para saber cuál sí vende.', campo: '¿Dónde la vas a poner?', boton: 'Hacerla',
    si: async (t) => {
      const l = { clave: claveDe(t), nombre: t.trim().slice(0, 60) }
      if (l.clave.length < 2) return di('Escribe el nombre del lugar.', true), false
      const r = await haz(() => datos.liga(l))
      if (r !== false) setAbre(l)
      return r
    },
  })
  return (
    <section className="tarjeta llegan">
      <h2>De dónde llegan</h2>
      <p>{!listo ? 'Contando…' : V.mal ? `No se pudo contar. ${V.mal}` : lecturaDeLlegada(filas, total)}</p>
      {V && !V.mal && filas.length > 0 && <div className={listo ? '' : 'viejo'}>
        <p className="leyenda"><i className="p3" />Pidieron<i className="p2" />Solo dibujaron<i className="p1" />Solo entraron</p>
        <table>
          <thead><tr><th scope="col">Lugar</th><th scope="col" aria-label="En barras" /><th scope="col">Entraron</th><th scope="col">Dibujaron</th><th scope="col">Pidieron</th><th scope="col">Vendido</th></tr></thead>
          <tbody>{filas.map((f) => <Fila key={f.clave} f={f} mayor={mayor} abre={() => setAbre(f)} />)}</tbody>
        </table>
      </div>}
      <div className="fila"><Boton icono="mas" onClick={nueva}>Otra liga</Boton></div>
      <Cajon abierto={!!abre} onCierra={() => setAbre(null)} titulo={abre?.nombre} ancho={480}>{abre && <Liga l={abre} cierra={() => setAbre(null)} />}</Cajon>
    </section>
  )
}

function Fila({ f, mayor, abre }) {
  const p = Math.min(f.pide, f.entra)
  const d = Math.max(0, Math.min(f.dibuja, f.entra) - p)
  const e = Math.max(0, f.entra - d - p)
  const dice = `${f.nombre}: entraron ${f.entra}, dibujaron ${f.dibuja}, pidieron ${f.pide}`
  return (
    <tr>
      <th scope="row">{f.liga ? <button type="button" onClick={abre}>{f.nombre}</button> : f.nombre}</th>
      <td className="tramos"><span title={dice} style={{ width: `${(f.entra / mayor) * 100}%` }}>{[[p, 'p3'], [d, 'p2'], [e, 'p1']].map(([n, c]) => n > 0 && <i key={c} className={c} style={{ flexGrow: n }} />)}</span></td>
      <td data-que={f.entra === 1 ? 'entró' : 'entraron'}>{f.web ? f.entra : ''}</td><td data-que={f.dibuja === 1 ? 'dibujó' : 'dibujaron'}>{f.web ? f.dibuja : ''}</td><td data-que={f.pide === 1 ? 'pidió' : 'pidieron'}>{f.pide}</td><td>{f.centavos ? pesos(f.centavos) : ''}</td>
    </tr>
  )
}

function Liga({ l, cierra }) {
  const { b, haz, di, pregunta, dueno } = useMesa()
  const liga = ligaDesde(l.clave, sitio)
  const { n, d } = codigoQR(liga)
  const dominio = sitio.replace(/^https?:\/\//, '').replace(/\/$/, '')
  const existe = b.ligas?.some((x) => x.clave === l.clave)
  return (
    <div className="liga-qr">
      <h2>{l.nombre}</h2>
      <p>Quien entre por aquí cuenta para este lugar, aunque pida hasta un mes después.</p>
      <svg viewBox={`-3 -3 ${n + 6} ${n + 6}`} shapeRendering="crispEdges" role="img" aria-label={`Código QR de ${l.nombre}`}><rect x="-3" y="-3" width={n + 6} height={n + 6} fill="#fff" /><path d={d} /></svg>
      <code>{liga}</code>
      <div className="fila">
        <Boton tipo="pri" icono="baja" onClick={async () => guarda(`letrero-${l.clave}.png`, await letrero({ liga, dominio }))}>Letrero para imprimir</Boton>
        <Boton icono="copia" onClick={() => navigator.clipboard.writeText(liga).then(() => di('Liga copiada.'), () => di('No se pudo copiar, cópiala a mano.', true))}>Copiar liga</Boton>
        {dueno && existe && <Boton tipo="chico" onClick={() => pregunta({ titulo: `¿Quitar ${l.nombre}?`, dice: 'Lo que ya se contó se queda. Quien use esa liga entra igual, pero cuenta como «otra página».', boton: 'Quitar', peligro: true, si: async () => { const r = await haz(() => datos.quitaLiga(l.clave), 'Liga fuera.'); if (r !== false) cierra(); return r } })}>Quitar</Boton>}
      </div>
      <p className="chico">El letrero sale en media carta. Mándalo a la papelería por WhatsApp o ponlo dos por hoja.</p>
    </div>
  )
}
