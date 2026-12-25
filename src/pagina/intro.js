/* La apertura es un video que acaba a oscuras, y a oscuras empieza la página: la chispa que se ve después ya es la lámpara de la portada,
   en vivo. Por eso no se nota dónde acaba uno y empieza la otra.
   Si la saltas o si la red no alcanza, pasa lo mismo que en la historia: se va la luz. De ahí siempre se sigue la chispa, así que nunca hay
   un corte.
   Lleva sonido. Como ningún navegador deja sonar una página que nadie ha tocado, la chispa espera el dedo y con ese toque arranca, sonando desde
   el primer cuadro. Si nadie la toca corre sola, callada, y al primer toque suena. */
import { app } from './app.js'
import { repon } from './coreografia.js'
import { suena } from './sonido.js'
import { $, memoria, raiz } from './util.js'

/** Desde qué segundo la lámpara ya cae donde va a estar en la página. Lo dice `python blender/apertura/apertura.py --tiempos`. */
const CUARTOS = 9.45
const PELI = './cuaderno/apertura.mp4'
const SOLA = 7000 // cuánto espera la chispa antes de correr sin sonido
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
    setTimeout(() => raiz.classList.remove('naciendo'), 4000) // aunque la hoja no llegue nunca, las letras y los botones sí salen
    await Promise.race([c.nace(), espera(6000)])
    raiz.classList.remove('intro')
    caja.hidden = true
    v.pause()
    if (v.src.startsWith('blob:')) URL.revokeObjectURL(v.src)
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
  v.src = PELI
  raiz.classList.add('intro')
  return intro()
}

/** Regresa «acabo» si se vio completa y «se-va» si hubo que cortarla. */
function corre(v, caja, c) {
  return new Promise((sale) => {
    let desde = performance.now()
    let vio = 0 // hasta qué segundo se ha visto
    let marco = 0
    let espera_ = false // la chispa está esperando que la toquen
    let sola = false // ya se intentó que corriera sin que nadie la tocara
    let callada
    const calla = (si) => {
      v.muted = callada = si
      $('#con-sonido').textContent = si ? 'Ponerle sonido' : 'Quitarle el sonido'
    }
    let otro = false // ya se intentó por el otro camino
    let y0 = null
    let pinto = 0
    const luz = getComputedStyle($('#derrame')).display !== 'none' && $('#derrame').getContext('2d', { alpha: false })
    const acaba = (como) => {
      cancelAnimationFrame(marco)
      for (const q in oye) removeEventListener(q, oye[q])
      caja.onclick = v.onended = v.onerror = null
      sale(como)
    }
    const salta = () => acaba('se-va')
    // con el dedo, querer bajar es querer entrar. Un toque nomás no la quita: se da sin querer
    const oye = {
      wheel: salta,
      keydown: (e) => (['Escape', 'PageDown', 'ArrowDown', 'End'].includes(e.key) || (e.key === ' ' && !e.target.closest?.('button'))) && salta(),
      touchstart: (e) => (y0 = e.touches[0].clientY),
      touchmove: (e) => y0 !== null && Math.abs(y0 - e.touches[0].clientY) > 60 && salta(),
    }
    for (const q in oye) addEventListener(q, oye[q], { passive: true })
    const arranca = () => {
      v.muted = callada
      v.play()?.then(() => espera_ || caja.classList.remove('a-mano'), (e) => {
        if (e.name === 'NotAllowedError') pideDedo()
        else if (e.name !== 'AbortError') otraVia()
      })
    }
    /** La chispa espera el dedo. Mientras, el video se va bajando callado y parado en su primer cuadro: así al tocarla no tarda. */
    const pideDedo = async () => {
      if (espera_) return
      espera_ = true
      desde = performance.now()
      caja.classList.add('a-mano')
      if (callada) return // ni callado lo deja: no hay nada que adelantar
      v.muted = true
      await v.play().catch(() => {})
      if (!espera_ || sola) return // en lo que llegaba, ya corrió
      v.pause()
      v.currentTime = 0
      v.muted = callada
    }
    /** Nadie la tocó: corre como puede, sin sonido. */
    const correSola = () => {
      sola = true
      calla(true)
      v.play().then(() => {
        if (!espera_) return
        espera_ = false
        desde = performance.now()
        caja.classList.remove('a-mano')
      }, () => calla(suena.callado))
    }
    /** Hay servidores que no saben dar un video por pedazos y teléfonos que así no lo abren: se baja completo y se intenta de nuevo. */
    const otraVia = async () => {
      if (otro || vio) return salta()
      otro = true
      try {
        const r = await fetch(PELI)
        if (!r.ok) throw new Error(r.status)
        v.src = URL.createObjectURL(await r.blob())
        desde = performance.now()
        arranca()
      } catch {
        salta()
      }
    }
    caja.onclick = (e) => {
      const b = e.target.closest('button')
      if (b?.id === 'saltar') return salta()
      suena.despierta() // con este toque la página también ya puede sonar
      if (b?.id === 'con-sonido') suena.calla(!callada)
      calla(suena.callado)
      if (!espera_) return
      espera_ = false
      desde = performance.now()
      caja.classList.remove('a-mano')
      arranca()
    }
    calla(suena.callado)
    if (navigator.userActivation?.hasBeenActive) suena.despierta()
    v.onended = () => acaba('acabo')
    v.onerror = otraVia
    if (v.error) otraVia()
    else arranca()
    // si el video se detiene en serio, porque la red no alcanza o el aparato no puede, no se espera para siempre
    const cuida = () => {
      const ya = performance.now()
      if (espera_) {
        if (document.hidden) desde = ya
        else if (ya - desde > (v.readyState < 2 ? 10000 : 15000)) return salta() // la red no alcanza, o no hay modo de que corra
        else if (ya - desde > SOLA && !sola && v.readyState > 1) correSola()
      } else if (v.currentTime > vio) {
        if (!vio) caja.classList.add('corre')
        vio = v.currentTime
        desde = ya
      } else if (document.hidden) desde = ya
      else if (ya - desde > (vio ? 2200 : 6000)) return salta()
      if (luz && vio && ya - pinto > 60) luz.drawImage(v, 0, 0, 9, 16), (pinto = ya) // nueve por dieciséis pixeles alcanzan para saber de qué color alumbra
      if (v.currentTime >= CUARTOS && !('cuartos' in caja.dataset)) empata(v, caja, c)
      marco = requestAnimationFrame(cuida)
    }
    marco = requestAnimationFrame(cuida)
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
