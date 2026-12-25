import { Component, createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import * as L from '../../motor/index.js'
import { datos, EJEMPLO, quien } from '../comun/datos/panel.js'
import { cola, hoy } from './logica.js'
import { Boton, Campo, Icono, Pregunta, Vacio } from './piezas.jsx'
import { Hoy } from './pantallas/Hoy.jsx'
import { DetallePedido, Pedidos } from './pantallas/Pedidos.jsx'
import { Cola } from './pantallas/Cola.jsx'
import { HojaImprime } from './Imprime.jsx'
import { raizDe } from '../comun/ligas.js'

const Filamento = lazy(() => import('./pantallas/Filamento.jsx'))
const Lamparas = lazy(() => import('./pantallas/Lamparas.jsx'))
const Clientes = lazy(() => import('./pantallas/Clientes.jsx'))
const Dinero = lazy(() => import('./pantallas/Dinero.jsx'))
const Gato = lazy(() => import('./pantallas/Gato.jsx'))
const Contenido = lazy(() => import('./pantallas/Contenido.jsx'))
const Cobros = lazy(() => import('./pantallas/Cobros.jsx'))
const Ajustes = lazy(() => import('./pantallas/Ajustes.jsx'))
const Venta = lazy(() => import('./pantallas/Venta.jsx'))

const Mesa = createContext(null)
/** Todo lo que una pantalla necesita: los datos, cómo cambiarlos y a dónde ir. */
export const useMesa = () => useContext(Mesa)
export const sitio = raizDe()

/** Si una pantalla truena, se queda ella sola: las demás siguen sirviendo. */
class Red extends Component {
  state = { mal: null }
  static getDerivedStateFromError = (mal) => ({ mal })
  render() {
    return this.state.mal ? <div className="espera"><Vacio accion={<Boton tipo="pri" onClick={() => this.setState({ mal: null })}>Intentar otra vez</Boton>}>Esta pantalla no pudo abrir, las demás siguen funcionando.</Vacio></div> : this.props.children
  }
}

/** Lo de diario a la vista. Lo que se usa una vez a la semana, o nunca, espera en «Más». */
const DIARIO = [['hoy', 'Hoy'], ['pedidos', 'Pedidos'], ['cola', 'Impresora'], ['lamparas', 'Lámparas'], ['dinero', 'Dinero']]
const RESTO = [['filamento', 'Filamento'], ['clientes', 'Clientes'], ['cobros', 'Cobros'], ['contenido', 'Contenido'], ['gato', 'El gato'], ['ajustes', 'Ajustes']]
const PANTALLAS = { hoy: Hoy, pedidos: Pedidos, cola: Cola, filamento: Filamento, lamparas: Lamparas, clientes: Clientes, dinero: Dinero, gato: Gato, contenido: Contenido, cobros: Cobros, ajustes: Ajustes, venta: Venta }
const ruta = () => {
  const [p, id] = location.hash.replace(/^#\/?/, '').split('/')
  return { p: PANTALLAS[p] ? p : 'hoy', id: id || null }
}

export function App() {
  const [yo, setYo] = useState(undefined)
  useEffect(() => void datos.sesion().then(setYo, () => setYo(null)), [])
  if (yo === undefined) return <div className="espera"><Icono n="gato" t={72} /></div>
  if (!yo || yo.fuera) return <Entrada fuera={yo?.fuera && yo.correo} alEntrar={setYo} />
  return <Taller yo={yo} alSalir={() => datos.sal().then(() => setYo(null))} />
}

function Entrada({ fuera, alEntrar }) {
  const [primera, setPrimera] = useState(location.hash.includes('arranque'))
  const [x, setX] = useState({ correo: '', clave: '', nombre: '', codigo: '' })
  const [mal, setMal] = useState(fuera ? `La cuenta ${fuera} no es del equipo.` : '')
  const pon = (k) => (v) => setX((a) => ({ ...a, [k]: v }))
  const va = async () => {
    setMal('')
    try {
      const yo = primera ? await datos.arranca(x) : await datos.entra(x.correo, x.clave)
      if (yo?.fuera) return setMal(`La cuenta ${yo.correo} no es del equipo.`)
      history.replaceState(null, '', location.pathname + location.search)
      alEntrar(yo)
    } catch (e) {
      setMal(e.message)
    }
  }
  return (
    <form className="entrada" onSubmit={(e) => { e.preventDefault(); va() }}>
      <Icono n="gato" t={84} />
      <h1>{primera ? 'Este es tu panel.' : 'Entra al taller.'}</h1>
      {primera && <p>Tu cuenta va a ser la que administra. El código solo sirve una vez.</p>}
      {primera && <Campo etiqueta="Código de arranque" onEscribe={pon('codigo')} autoComplete="off" autoCapitalize="characters" />}
      {primera && <Campo etiqueta="Tu nombre, o el del estudio" onEscribe={pon('nombre')} autoComplete="name" />}
      <Campo etiqueta="Correo" tipo="email" onEscribe={pon('correo')} autoComplete="username" inputMode="email" />
      <Campo etiqueta={primera ? 'Contraseña nueva' : 'Contraseña'} tipo="password" onEscribe={pon('clave')} autoComplete={primera ? 'new-password' : 'current-password'} ayuda={primera ? 'De 10 letras o más.' : ''} />
      {mal && <p className="mal" role="alert">{mal}</p>}
      <Boton tipo="pri grande" onClick={va}>{primera ? 'Abrir el panel' : 'Entrar'}</Boton>
      <button type="submit" hidden />
      <button type="button" className="liga" onClick={() => setPrimera(!primera)}>{primera ? 'Ya tengo cuenta' : 'Es la primera vez'}</button>
    </form>
  )
}

function Taller({ yo, alSalir }) {
  const [b, setB] = useState(null)
  const [mal, setMal] = useState('')
  const [r, setR] = useState(ruta)
  const [toast, setToast] = useState(null)
  const [pregunta, setPregunta] = useState(null)
  const [aImprimir, setAImprimir] = useState(null)
  const [mas, setMas] = useState(false)
  const [resto, setResto] = useState(false)
  const antes = useRef(null)
  const trae = useCallback(async () => {
    try {
      const x = await datos.carga()
      L.agregaColores(x.colores)
      L.ponTopes(x.ajustes.impresora)
      const nuevos = antes.current && x.pedidos.filter((p) => p.origen === 'pagina' && !antes.current.has(p.id))
      antes.current = new Set(x.pedidos.map((p) => p.id))
      setB(x)
      setMal('')
      if (nuevos?.length) llego(nuevos[0])
    } catch (e) {
      setMal(e.message)
    }
  }, [])
  const di = useCallback((texto, malo) => {
    setToast({ texto, malo, id: Math.random() })
  }, [])
  const llego = (p) => {
    di(`Cayó un pedido: ${p.partidas[0].nombre}, de ${p.cliente.nombre.split(' ')[0]}.`)
    navigator.vibrate?.([80, 60, 80])
    if (globalThis.Notification?.permission === 'granted' && document.hidden) new Notification('Cayó un pedido', { body: `${p.partidas[0].nombre}, de ${p.cliente.nombre}`, icon: '../img/icono-192.png' })
  }
  useEffect(() => {
    trae()
    let deja
    quien.then((m) => (deja = m.panel.oye(trae)))
    const f = () => (setR(ruta()), setMas(false), scrollTo(0, 0))
    addEventListener('hashchange', f)
    const v = () => !document.hidden && trae()
    document.addEventListener('visibilitychange', v)
    const reloj = setInterval(trae, 60000) // la capa de la impresora avanza sola
    return () => (deja?.(), removeEventListener('hashchange', f), document.removeEventListener('visibilitychange', v), clearInterval(reloj))
  }, [])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), toast.malo ? 6000 : 3200)
    return () => clearTimeout(t)
  }, [toast])
  /** Hace algo, avisa cómo salió y trae lo nuevo. Regresa false si no se pudo. */
  const haz = useCallback(async (f, texto) => {
    try {
      const x = await f()
      await trae()
      if (texto) di(texto)
      return x ?? true
    } catch (e) {
      di(e.message, true)
      return false
    }
  }, [trae, di])
  const ve = useCallback((p, id) => (location.hash = `/${p}${id ? '/' + id : ''}`), [])
  const mesa = useMemo(() => b && { b, yo, haz, di, ve, trae, pregunta: setPregunta, imprime: setAImprimir, id: r.id, pendientes: hoy(b, new Date(), { historia: localStorage.getItem('sk-historia') }), cola: cola(b), dueno: yo.rol === 'dueno' }, [b, yo, haz, di, ve, trae, r])
  if (mal && !b) return <div className="espera"><Vacio accion={<Boton tipo="pri" onClick={trae}>Intentar otra vez</Boton>}>{mal}</Vacio></div>
  if (!b) return <div className="espera"><Icono n="gato" t={72} /></div>
  const P = PANTALLAS[r.p]
  const urgen = mesa.pendientes.filter((x) => x.peso >= 60).length
  const cuenta = { hoy: urgen, pedidos: b.pedidos.filter((p) => p.estado === 'pagado' || (p.estado === 'nuevo' && p.forma === 'efectivo')).length, gato: b.disenos.filter((d) => !d.revisado).length }
  const masCuenta = RESTO.reduce((n, [k]) => n + (cuenta[k] || 0), 0)
  const Liga = ({ k, t }) => <a href={`#/${k}`} aria-current={r.p === k ? 'page' : undefined}><Icono n={k} />{t}{cuenta[k] > 0 && <b className="cuantos">{cuenta[k]}</b>}</a>
  return (
    <Mesa.Provider value={mesa}>
      <aside className={mas ? 'abierto' : ''}>
        <a className="marca" href="#/hoy"><img src="../img/sello.svg" alt="" /><span>Skullcat<br />Studio</span></a>
        <a className="pildora" href="#/venta"><Icono n="mas" className="aro" t={34} />Venta</a>
        <nav aria-label="Secciones">{DIARIO.map(([k, t]) => <Liga key={k} k={k} t={t} />)}
          {mas ? RESTO.map(([k, t]) => <Liga key={k} k={k} t={t} />) : <details className="resto" open={resto || RESTO.some(([k]) => k === r.p)} onToggle={(e) => setResto(e.currentTarget.open)}>
            <summary><Icono n="puntos" />Más{masCuenta > 0 && <b className="cuantos">{masCuenta}</b>}</summary>
            {RESTO.map(([k, t]) => <Liga key={k} k={k} t={t} />)}
          </details>}</nav>
        <div className="abajo">
          <a href={sitio + (EJEMPLO ? '?ejemplo' : '')} target="_blank" rel="noopener"><Icono n="ojo" />Ver la página</a>
          {EJEMPLO ? <button type="button" onClick={() => haz(() => datos.reinicia(), 'El ejemplo empezó de nuevo.')}><Icono n="vuelta" />Empezar de nuevo</button> : <button type="button" onClick={alSalir}><Icono n="salir" />Salir</button>}
        </div>
      </aside>
      {EJEMPLO && <p className="cinta">Esto es un ejemplo. Los clientes y los pedidos son inventados, y nada sale de este navegador.</p>}
      <main key={r.p}><Red><Suspense fallback={<div className="espera"><Icono n="gato" t={60} /></div>}><P /></Suspense></Red></main>
      <nav className="barra" aria-label="Lo de diario"><Liga k="hoy" t="Hoy" /><Liga k="pedidos" t="Pedidos" /><a className="venta" href="#/venta" aria-label="Venta nueva"><Icono n="mas" t={28} /></a><Liga k="cola" t="Impresora" /><button type="button" onClick={() => setMas(!mas)} aria-expanded={mas}><Icono n="ajustes" />Más</button></nav>
      {mas && <div className="tapa" onClick={() => setMas(false)} />}
      <Red key={r.p + r.id}><DetallePedido /></Red>
      <Red key={aImprimir ? 'hoja' : ''}><HojaImprime de={aImprimir} onCierra={() => setAImprimir(null)} /></Red>
      <Pregunta de={pregunta} onCierra={() => setPregunta(null)} />
      {toast && <p key={toast.id} className={`toast ${toast.malo ? 'malo' : ''}`} role="status">{toast.texto}</p>}
    </Mesa.Provider>
  )
}
