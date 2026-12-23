/* La apertura: el cuaderno está cerrado en la mesa, le cae el sello, y se abre solo
   Es la misma cinta que las hojas, así que acaba exactamente donde empieza la página. Si la red o el aparato no dan, no hay apertura:
   se entra directo, y nadie se queda viendo una pantalla negra. */
import { app } from './app.js'
import { repon } from './coreografia.js'
import { suena } from './sonido.js'
import { $, memoria, raiz } from './util.js'

export async function intro() {
  if (!raiz.classList.contains('intro')) return false
  const c = app.cuaderno
  const caja = $('#intro')
  if (c) {
    caja.hidden = false
    app.ocupada = true
    document.body.style.overflow = 'hidden'
    scrollTo(0, 0)
    const salta = () => c.salta()
    const que = ['keydown', 'wheel', 'touchmove']
    caja.onclick = salta
    for (const q of que) addEventListener(q, salta, { once: true, passive: true })
    let golpe = false
    await c.abre({
      alSalir(p) {
        raiz.classList.add('intro-corre')
        if (!golpe && p > 0.1) (golpe = true), suena.estampa()
      },
    })
    for (const q of que) removeEventListener(q, salta)
    caja.hidden = true
    document.body.style.overflow = ''
    app.ocupada = false
  }
  memoria.pon('cuaderno', 1)
  raiz.classList.remove('intro', 'intro-corre')
  repon({ ya: true })
  return true
}
