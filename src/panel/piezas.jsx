/* Las piezas del panel. Lo que se toca se levanta, lo que se llena va hundido y lo demás se queda plano. */
import { useEffect, useId, useRef, useState } from 'react'
import * as L from '../../motor/index.js'
import { SELLO } from '../comun/sello.js'
import { trazaDibujo } from '../pagina/lamina.js'

export const pesos = (c) => (c < 0 ? '−' : '') + '$' + (Math.abs(c) / 100).toLocaleString('es-MX', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 })
/** Lo que es un cálculo no presume centavos. */
export const cerca = (c) => pesos(Math.round(c / 100) * 100)
export const centavos = (t) => Math.round(parseFloat(String(t).replace(/[^\d.]/g, '') || '0') * 100)
export const dura = (m) => (m < 60 ? `${Math.max(1, Math.round(m))} min` : `${Math.floor(m / 60)} h${Math.round(m % 60) ? ` ${Math.round(m % 60)} min` : ''}`)
export const hora = (d) => new Date(d).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s*([ap])\.\s*m\./, ' $1m')
export const dia = (d) => {
  const x = new Date(d)
  const hoy = new Date()
  const n = Math.round((new Date(x.toDateString()) - new Date(hoy.toDateString())) / 864e5)
  return n === 0 ? 'hoy' : n === -1 ? 'ayer' : n === 1 ? 'mañana' : n > 1 && n < 7 ? `el ${x.toLocaleDateString('es-MX', { weekday: 'long' })}` : x.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })
}
export const cuando = (d) => {
  const m = (Date.now() - new Date(d)) / 6e4
  return m < 1 ? 'ahorita' : m < 60 ? `hace ${Math.round(m)} min` : m < 60 * 20 ? `hace ${Math.round(m / 60)} h` : `${dia(d)}`
}
export const cm = (mm) => Math.round(mm / 10)

const T = {
  hoy: 'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.400 1.400M18.400 5.600L17 7M7 17l-1.400 1.400M12 8a4 4 0 100 8 4 4 0 000-8z',
  pedidos: 'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5',
  cola: 'M6 9V4h12v5M6 17H4v-7h16v7h-2M8 14h8v6H8z',
  filamento: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 9a3 3 0 100 6 3 3 0 000-6zM20 12v8h2',
  lamparas: 'M8 4h8l3 10H5zM10 14v4M14 14v4M8 20h8',
  clientes: 'M12 5a3.500 3.500 0 100 7 3.500 3.500 0 000-7zM5 20c1-5 13-5 14 0',
  dinero: 'M4 7h16v10H4zM12 9.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5zM7 12h.01M17 12h.01',
  contenido: 'M4 8h3l2-3h6l2 3h3v11H4zM12 10a3 3 0 100 6 3 3 0 000-6z',
  ajustes: 'M5 7h9M18 7h1M5 17h1M10 17h9M16 5a2 2 0 100 4 2 2 0 000-4zM8 15a2 2 0 100 4 2 2 0 000-4z',
  cobros: 'M3 6h18v12H3zM3 10h18M7 15h4',
  mas: 'M12 5v14M5 12h14',
  menos: 'M5 12h14',
  cierra: 'M6 6l12 12M18 6L6 18',
  flecha: 'M9 5l7 7-7 7',
  baja: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  sube: 'M12 20V9M7 13l5-5 5 5M5 4h14',
  busca: 'M10.500 4a6.500 6.500 0 100 13 6.500 6.500 0 000-13zM15.500 15.500L21 21',
  wa: 'M5 19l1-3.500A7.500 7.500 0 1112 19a8 8 0 01-3.500-.8zM9 9c0 4 2.500 6 5.500 6.200l1-1.700-2-1-1 .8c-1-.4-1.600-1-2-2l.8-1L10.500 8z',
  impresora: 'M5 4h14v4H5zM7 8v12M17 8v12M5 20h14M12 8v3M10 11h4l-2 3z',
  puntos: 'M5.500 12h.01M12 12h.01M18.500 12h.01',
  ojo: 'M2.500 12C6 6 18 6 21.500 12 18 18 6 18 2.500 12zM12 9.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5z',
  tache: 'M6 6l12 12M18 6L6 18',
  palomita: 'M5 13l4.500 4.500L19 7',
  copia: 'M9 9h11v11H9zM5 15H4V4h11v1',
  casa: 'M4 11l8-7 8 7v9H4zM10 20v-6h4v6',
  camion: 'M3 6h11v10H3zM14 10h4l3 3v3h-7M7 16a2 2 0 100 4 2 2 0 000-4zM17 16a2 2 0 100 4 2 2 0 000-4z',
  regalo: 'M4 9h16v4H4zM5 13h14v7H5zM12 9v11M12 9C8 9 7 4 10 4c2 0 2 5 2 5s0-5 2-5c3 0 2 5-2 5z',
  vuelta: 'M5 12a7 7 0 107-7c-2.500 0-4.500 1.200-6 3M6 4v4h4',
  salir: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
}
export const Icono = ({ n, t = 22, ...p }) =>
  n === 'gato' ? (
    <svg viewBox="-20 -40 440 440" width={t} height={t} fill="currentColor" aria-hidden="true" {...p}><path d={SELLO} fillRule="evenodd" /></svg>
  ) : (
    <svg viewBox="0 0 24 24" width={t} height={t} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}><path d={T[n]} /></svg>
  )

/** Un botón que espera a que termine lo que hace y no se deja tocar dos veces. */
export function Boton({ tipo = '', icono, children, onClick, className = '', ...p }) {
  const [va, setVa] = useState(false)
  const vivo = useRef(true)
  useEffect(() => () => void (vivo.current = false), [])
  return (
    <button type="button" className={`b ${tipo} ${className}`} aria-busy={va || undefined} disabled={va || p.disabled} {...p} onClick={async (e) => {
      const r = onClick?.(e)
      if (r?.then) {
        setVa(true)
        try { await r } finally { vivo.current && setVa(false) }
      }
    }}>
      {icono && <Icono n={icono} t={20} />}
      {children}
    </button>
  )
}
export const Pildora = ({ children, ...p }) => <button type="button" className="pildora" {...p}><Icono n="mas" className="aro" t={34} />{children}</button>

export function Campo({ etiqueta, ayuda, unidad, onListo, valor, tipo = 'text', filas, opciones, className = '', ...p }) {
  const id = useId()
  const [v, setV] = useState(valor ?? '')
  const antes = useRef(valor)
  useEffect(() => {
    if (valor !== antes.current) setV(valor ?? '')
    antes.current = valor
  }, [valor])
  const cierra = () => v !== (valor ?? '') && onListo?.(v)
  const c = { id, value: v, onChange: (e) => (setV(e.target.value), p.onEscribe?.(e.target.value), opciones && onListo?.(e.target.value)), onBlur: opciones ? undefined : cierra, onKeyDown: (e) => e.key === 'Enter' && !filas && e.currentTarget.blur() }
  const { onEscribe, ...r } = p
  return (
    <div className={`campo ${className}`}>
      {etiqueta && <label htmlFor={id}>{etiqueta}</label>}
      <div className="hundido">
        {unidad === '$' && <span className="unidad antes">$</span>}
        {opciones ? <select {...r} {...c}>{opciones.map((o) => <option key={o[0]} value={o[0]}>{o[1]}</option>)}</select> : filas ? <textarea rows={filas} {...r} {...c} /> : <input type={tipo} {...r} {...c} />}
        {unidad && unidad !== '$' && <span className="unidad">{unidad}</span>}
      </div>
      {ayuda && <small>{ayuda}</small>}
    </div>
  )
}
export const Interruptor = ({ si, onCambia, children, ayuda, ...p }) => (
  <label className="interruptor"><input type="checkbox" role="switch" checked={!!si} onChange={(e) => onCambia(e.target.checked)} {...p} /><i /><span>{children}{ayuda && <small>{ayuda}</small>}</span></label>
)
export const Selector = ({ valor, opciones, onCambia, nombre }) => (
  <div className="selector" role="radiogroup" aria-label={nombre}>{opciones.map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={k === valor} onClick={() => onCambia(k)}>{t}</button>)}</div>
)
export const Vacio = ({ children, accion }) => <div className="vacio"><Icono n="gato" t={64} /><p>{children}</p>{accion}</div>
export const Punto = ({ c }) => <i className="punto" style={{ '--c': c }} />
export const Tinta = ({ b, id }) => {
  const c = b.colores.find((k) => k.id === id)
  return <span className="tinta"><Punto c={c?.plastico || '#1c1410'} />{id === 'base' ? 'Negro, de la base' : c?.nombre || id}</span>
}
/** El rollo visto de lado: lo que queda es área, así que el radio sale de una raíz. */
export const Rollo = ({ c, l }) => <i className="rollo" style={{ '--c': c || 'transparent', '--r': `${Math.round(Math.sqrt(0.1 + 0.8 * Math.min(1, Math.max(0, l))) * 100)}%` }} />
export const Medidor = ({ de, total, tono = '' }) => <span className={`riel ${tono}`} role="img" aria-label={`${Math.round((de / total) * 100)} por ciento`}><i style={{ width: `${Math.min(100, Math.max(2, (de / total) * 100))}%` }} /></span>

/** El dibujo de una lámpara, en crema sobre lo oscuro. */
export function Mini({ d, codigo, w = 72, h = 84, className = '' }) {
  const r = useRef()
  useEffect(() => {
    const x = d || (codigo && L.descifra(codigo))
    const c = r.current?.getContext('2d')
    if (!c) return
    const k = 2
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, w * k, h * k)
    if (!x) return
    const m = L.medidas(x)
    const e = Math.min((w * k * 0.9) / m.ancho, (h * k * 0.92) / m.alto)
    trazaDibujo(c, x, (w * k) / 2, h * k * 0.96, 250 * e, { fina: 0.9, gruesa: 2.6, meridianos: w > 100 ? 22 : 11, color: '#f8e9ca' })
  }, [d, codigo, w, h])
  return <canvas ref={r} width={w * 2} height={h * 2} style={{ width: w, height: h }} className={`mini ${className}`} aria-hidden="true" />
}

/** Un cajón que entra por la derecha, o desde abajo en el celular. */
export function Cajon({ abierto, onCierra, titulo, children, ancho = 560 }) {
  const r = useRef()
  useEffect(() => {
    const d = r.current
    if (abierto && !d.open) {
      d.showModal()
      d.focus()
    }
    if (!abierto && d.open) d.close()
  }, [abierto])
  return (
    <dialog ref={r} tabIndex={-1} className="cajon" style={{ '--ancho': ancho + 'px' }} onClose={onCierra} onClick={(e) => e.target === r.current && onCierra()} aria-label={titulo}>
      {abierto && <><button type="button" className="redondo cierra" onClick={onCierra} aria-label="Cerrar"><Icono n="cierra" t={20} /></button>{children}</>}
    </dialog>
  )
}
/** Una pregunta corta antes de algo que no tiene regreso. */
export function Pregunta({ de, onCierra }) {
  const [t, setT] = useState('')
  useEffect(() => setT(de?.inicial || ''), [de])
  return (
    <Cajon abierto={!!de} onCierra={onCierra} titulo={de?.titulo} ancho={460}>
      {de && <div className="pregunta"><h2>{de.titulo}</h2><p>{de.dice}</p>
        {de.campo && <Campo etiqueta={de.campo} valor={t} onEscribe={setT} onListo={setT} autoFocus inputMode={de.modo} unidad={de.unidad} />}
        {de.opciones && <div className="fila">{de.opciones.map((o) => <Boton key={o} tipo="chico" onClick={() => setT(o)}>{o}</Boton>)}</div>}
        <div className="fila"><Boton tipo={de.peligro ? 'peligro' : 'pri'} onClick={async () => { if (await de.si(t) !== false) onCierra() }}>{de.boton}</Boton><Boton onClick={onCierra}>No</Boton></div></div>}
    </Cajon>
  )
}
export const guarda = (nombre, datos, tipo = 'application/octet-stream') => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(datos instanceof Blob ? datos : new Blob([datos], { type: tipo }))
  a.download = nombre
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}
