/* La apertura es un video que acaba a oscuras, y a oscuras empieza la página: la chispa que se ve después ya es la lámpara de la portada,
   en vivo. Por eso no se nota dónde acaba uno y empieza la otra.
   Si la saltas, si la red no alcanza o si el teléfono no quiere correr el video, pasa lo mismo que en la historia: se va la luz. De ahí
   siempre se sigue la chispa, así que nunca hay un corte. */
import { app } from './app.js'
import { repon } from './coreografia.js'
import { suena } from './sonido.js'
import { $, memoria, raiz } from './util.js'

/** Desde qué segundo la lámpara ya cae donde va a estar en la página. Lo escribe blender/apertura.py en el video. */
const CUARTOS = 8.95
const espera = (ms) => new Promise((r) => setTimeout(r, ms))

export async function intro() {
  if (!raiz.classList.contains('intro')) return false
  const c = app.cuaderno
  const caja = $('#intro')
  const v = $('#peli')
  if (c) {
    app.ocupada = true
    scrollTo(0, 0)
    c.apagaTodo()
    const como = await corre(v, caja, c)
    caja.classList.add(como)
    if (como === 'se-va') suena.truena()
    await espera(como === 'se-va' ? 420 : 60)
    raiz.classList.add('naciendo')
    await Promise.race([c.nace(), espera(6000)])
    raiz.classList.remove('intro')
    caja.hidden = true
    v.pause()
    v.removeAttribute('src')
    v.load()
    app.ocupada = false
  }
  memoria.pon('cuaderno', 1)
  raiz.classList.remove('intro')
  repon({ ya: true })
  return true
}

/** Para verla cuando quieras. Como ya tocaste la página, puede traer su sonido. */
export function otraVez() {
  const caja = $('#intro')
  const v = $('#peli')
  caja.hidden = false
  caja.className = ''
  delete caja.dataset.cuartos
  v.removeAttribute('style')
  v.muted = suena.callado
  $('#con-sonido').textContent = v.muted ? 'Con sonido' : 'Sin sonido'
  v.src = './cuaderno/apertura.mp4'
  raiz.classList.add('intro')
  return intro()
}

/** Regresa «acabo» si se vio completa y «se-va» si hubo que cortarla. */
function corre(v, caja, c) {
  return new Promise((sale) => {
    let desde = performance.now()
    let vio = 0 // hasta qué segundo se ha visto
    let marco = 0
    const que = ['keydown', 'wheel']
    const acaba = (como) => {
      cancelAnimationFrame(marco)
      for (const q of que) removeEventListener(q, salta)
      caja.onclick = v.onended = v.onerror = null
      sale(como)
    }
    const salta = () => acaba('se-va')
    for (const q of que) addEventListener(q, salta, { once: true, passive: true })
    caja.onclick = (e) => {
      const b = e.target.closest('#con-sonido')
      if (!b) return salta()
      v.muted = !v.muted
      suena.despierta()
      b.textContent = v.muted ? 'Con sonido' : 'Sin sonido'
    }
    v.onended = () => acaba('acabo')
    v.onerror = salta
    v.play()?.catch(salta)
    // si el video se detiene en serio, porque la red no alcanza o el aparato no puede, no se espera para siempre
    const cuida = () => {
      const ya = performance.now()
      if (v.currentTime > vio) {
        if (!vio) caja.classList.add('corre')
        vio = v.currentTime
        desde = ya
      } else if (document.hidden) desde = ya
      else if (ya - desde > (vio ? 2200 : 6000)) return salta()
      if (v.currentTime >= CUARTOS && !caja.dataset.cuartos) empata(v, caja, c)
      marco = requestAnimationFrame(cuida)
    }
    cuida()
  })
}

/** De aquí en adelante el video se pone justo encima de donde va la foto de la portada: es la misma cámara, así que la lámpara no se mueve
    ni un pixel cuando el video se vuelve la página. Pasa a media oscuridad. */
function empata(v, caja, c) {
  caja.dataset.cuartos = ''
  if (c.lado !== 'alta') return
  const { x, y, w, h } = c.base
  const ancho = (h * 9) / 16
  Object.assign(v.style, { left: `${x + w / 2 - ancho / 2}px`, top: `${y}px`, width: `${ancho}px`, height: `${h}px`, objectFit: 'fill' })
}
