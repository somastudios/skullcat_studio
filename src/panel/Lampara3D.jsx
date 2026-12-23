/* La lámpara de verdad adentro del panel, girando. Se carga solo cuando hace falta. */
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import * as L from '../../motor/index.js'
import { Mini } from './piezas.jsx'

export const Lampara3D = forwardRef(function Lampara3D({ codigo, d, avance = 1, noche = true, abre = false, zoom = 1, y = 0, alto = 320 }, ref) {
  const lienzo = useRef()
  const e = useRef()
  const [mal, setMal] = useState(false)
  const dis = d || (codigo ? L.descifra(codigo) : null)
  const clave = dis ? JSON.stringify(dis) : ''
  useImperativeHandle(ref, () => ({ get escena() { return e.current } }))
  useEffect(() => {
    let vivo = true
    let ojo
    import('../escena/index.js').then(({ crea }) => {
      if (!vivo || !lienzo.current) return
      const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches
      e.current = crea(lienzo.current, { ruta: '../', quieto, detalle: 0.6 })
      if (!e.current) return setMal(true)
      ojo = new ResizeObserver(() => e.current?.mide())
      ojo.observe(lienzo.current)
      pon(true)
    })
    return () => {
      vivo = false
      ojo?.disconnect()
      e.current?.pausa(true)
      e.current?.gl.dispose()
      e.current?.gl.forceContextLoss()
      e.current = null
    }
  }, [])
  const pon = (ya) => {
    const s = e.current
    if (!s || !dis) return
    s.encuadra({ x: 0, y, zoom }, ya)
    s.pon(L.resuelve(dis), { ms: ya ? 0 : 700 })
    s.luz(noche, { ya })
    if (ya && avance < 1) s.imprime(0, { ya: true })
    s.imprime(avance, { segundos: 1.6 })
    s.abre(abre)
  }
  useEffect(() => pon(false), [clave, avance, noche, abre, zoom, y])
  const agarre = useRef(null)
  if (mal || !dis) return <div className="tres-d" style={{ height: alto }}>{dis && <Mini d={dis} w={200} h={230} />}</div>
  return (
    <canvas ref={lienzo} className="tres-d" style={{ height: alto }} aria-label="La lámpara en 3D, se puede girar" role="img"
      onPointerDown={(q) => { agarre.current = q.clientX; q.currentTarget.setPointerCapture(q.pointerId) }}
      onPointerMove={(q) => { if (agarre.current === null) return; e.current?.gira((q.clientX - agarre.current) * 0.011); agarre.current = q.clientX }}
      onPointerUp={() => (agarre.current = null)} />
  )
})
