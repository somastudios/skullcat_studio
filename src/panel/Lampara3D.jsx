/* La lámpara de verdad adentro del panel, girando. Se carga solo cuando hace falta.
   Hay un solo motor para todo el panel y va pasando de pantalla en pantalla: antes cada una abría el suyo y tiraba el anterior, y en un celular,
   con la página también abierta, eso acababa con la memoria y cerraba la aplicación. */
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import * as L from '../../motor/index.js'
import { Mini } from './piezas.jsx'

let motor = null // la promesa del único: { e, lienzo }, o null si el aparato no puede
const fila = [] // quién lo quiere. Lo tiene quien llegó al último, y al irse regresa con el de antes
function traeMotor() {
  return (motor ??= import('../escena/index.js').then(({ crea }) => {
    const lienzo = document.createElement('canvas')
    const e = crea(lienzo, { ruta: '../', quieto: matchMedia('(prefers-reduced-motion: reduce)').matches, detalle: 0.6 })
    if (!e) return null
    lienzo.addEventListener('webglcontextlost', () => { // si el celular se lo quita, no se pelea: quedan los dibujos
      motor = Promise.resolve(null)
      for (const q of fila) q.pierde()
    })
    e.pausa(true)
    return { e, lienzo }
  }, () => ((motor = null), null)))
}
function reparte() {
  traeMotor().then((m) => {
    const ultimo = fila.at(-1)
    for (const q of fila) if (q !== ultimo) q.presta()
    if (!m) return ultimo?.pierde()
    if (ultimo) ultimo.toma(m)
    else m.e.pausa(true)
  })
}

/** Para «De los dos lados»: mientras se ve la página, el panel no pinta nada. */
window.descansa = (si) => motor?.then((m) => m?.e.pausa(si || !fila.length))

export const Lampara3D = forwardRef(function Lampara3D({ codigo, d, avance = 1, noche = true, abre = false, zoom = 1, y = 0, alto = 320 }, ref) {
  const caja = useRef()
  const e = useRef(null)
  const [suyo, setSuyo] = useState(false)
  const dis = d || (codigo ? L.descifra(codigo) : null)
  const clave = dis ? JSON.stringify(dis) : ''
  const pon = useRef()
  pon.current = (ya) => {
    const s = e.current
    if (!s || !dis) return
    s.encuadra({ x: 0, y, zoom }, ya)
    s.pon(L.resuelve(dis), { ms: ya ? 0 : 700 })
    s.luz(noche, { ya })
    if (ya) s.imprime(avance < 1 ? 0 : 1, { ya: true })
    s.imprime(avance, { segundos: 1.6 })
    s.abre(abre)
  }
  useImperativeHandle(ref, () => ({ get escena() { return e.current } }))
  useEffect(() => {
    const ojo = new ResizeObserver(() => e.current?.mide())
    const yo = {
      toma(m) {
        if (!caja.current || e.current) return
        caja.current.append(m.lienzo)
        ojo.observe(m.lienzo)
        e.current = m.e
        m.e.mide()
        m.e.pausa(false)
        pon.current(true)
        setSuyo(true)
      },
      presta() {
        if (!e.current) return
        ojo.disconnect()
        e.current = null
        setSuyo(false)
      },
      pierde() {
        if (e.current) caja.current?.querySelector('canvas')?.remove()
        yo.presta()
      },
    }
    fila.push(yo)
    reparte()
    return () => {
      fila.splice(fila.indexOf(yo), 1)
      ojo.disconnect()
      e.current?.pausa(true)
      e.current = null
      reparte()
    }
  }, [])
  useEffect(() => pon.current(false), [clave, avance, noche, abre, zoom, y])
  const agarre = useRef(null)
  return (
    <div ref={caja} className="tres-d" style={{ height: alto }} aria-label="La lámpara en 3D, se puede girar" role="img"
      onPointerDown={(q) => { agarre.current = q.clientX; q.currentTarget.setPointerCapture(q.pointerId) }}
      onPointerMove={(q) => { if (agarre.current === null) return; e.current?.gira((q.clientX - agarre.current) * 0.011); agarre.current = q.clientX }}
      onPointerUp={() => (agarre.current = null)}>
      {!suyo && dis && <Mini d={dis} w={200} h={230} />}
    </div>
  )
})
