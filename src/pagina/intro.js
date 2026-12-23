/* La apertura: una película hecha en Blender que termina justo donde empieza la página
   Abajo ya está la escena de verdad, con la misma cámara y el mismo foco prendido. Al acabar no hay corte: el dibujo sale del
   foco y se come a la foto. Si la red o el celular no dan para la película, el foco se prende en vivo y pasa lo mismo:
   nadie se queda viendo una pantalla negra ni un video trabado. */
import { PRIMERA } from '../../motor/index.js'
import { app } from './app.js'
import { luz, repon } from './coreografia.js'
import { ENCUADRE, TOMAS, VELO } from './encuadres.js'
import { $, espera, memoria, raiz } from './util.js'

export async function intro() {
  if (!raiz.classList.contains('intro')) return false
  const caja = $('#intro')
  const v = $('video', caja)
  const e = app.escena
  const termina = () => {
    raiz.classList.remove('intro', 'intro-corre')
    caja.hidden = true
    v.pause()
    v.removeAttribute('src')
    memoria.pon('intro', 1)
    document.body.style.overflow = ''
    app.ocupada = false
  }
  // La película ya está corriendo: la echó a andar index.html, antes de que esto cargara
  const peli = () => raiz.classList.contains('intro-corre')
  const hay = () => !raiz.classList.contains('sin-peli')
  const cuando = (que) => new Promise((r) => v.addEventListener(que, () => r(que), { once: true }))
  const acabo = v.ended ? Promise.resolve() : cuando('ended')
  let salto = false
  const saltar = new Promise((r) => {
    const f = () => {
      salto = true
      r('salto')
    }
    caja.onclick = f
    addEventListener('keydown', f, { once: true })
    addEventListener('wheel', f, { once: true, passive: true })
    addEventListener('touchmove', f, { once: true, passive: true })
  })
  // Si la película se queda trabada se sigue de largo. Se ve si el video avanzó, no si llegó algún aviso: mientras la página carga,
  // los avisos llegan tarde aunque el video vaya bien
  const atorada = new Promise((r) => {
    let antes = -1
    let quieta = 0
    const ojo = setInterval(() => {
      if (!raiz.classList.contains('intro')) return clearInterval(ojo)
      if (!peli() || document.hidden) return
      if (v.currentTime > antes + 0.02) quieta = 0
      else if (++quieta > 2) clearInterval(ojo), r('atorada')
      antes = v.currentTime
    }, 280)
  })
  if (!e) {
    if (peli()) await Promise.race([acabo, saltar, atorada, espera(8500)])
    caja.classList.add('sale')
    await espera(200)
    return termina(), false
  }
  app.ocupada = true
  document.body.style.overflow = 'hidden'
  scrollTo(0, 0)
  const T = TOMAS[caja.classList.contains('horizontal') ? 'horizontal' : 'vertical']
  // El último cuadro de la película, ya en vivo, esperando abajo
  e.pon(PRIMERA, { ms: 0 })
  e.imprime(0, { ya: true })
  e.luz(true, { ya: true })
  e.encuadra(ENCUADRE.portada(), true)
  e.velo({ fuerza: 0 }, true)
  const camara = e.cine({ ancho: T.ancho, alto: T.alto, encuadre: T.encuadre })
  // Mientras corre, abajo se deja listo todo lo que sigue. Nada de esto detiene a quien quiere saltársela
  await Promise.race([saltar, Promise.race([e.texturas, espera(4000)]).then(() => e.compila())])
  e.ya()
  if (!salto) e.estrena()
  // La escena no dibuja mientras: la tarjeta es toda para el video
  e.pausa(true)
  let como = peli() ? 'corre' : 'nada'
  if (!peli() && hay() && !salto) como = await Promise.race([cuando('playing').then(() => 'corre'), saltar, cuando('sin-peli').then(() => 'nada'), espera(2600).then(() => 'nada')])
  if (como === 'corre') await Promise.race([saltar, acabo, atorada, espera(9500)])
  e.pausa(false)
  if (como === 'nada' && !salto) {
    // Sin película: a oscuras, y se prende el foco
    e.foquito(false, { ya: true })
    e.ya()
    v.pause()
    caja.classList.add('sale')
    await espera(380)
    e.foquito(true)
    await espera(950)
  } else {
    e.despierta()
    caja.classList.add('sale')
    await espera(salto ? 40 : 90)
  }
  // El relevo: se jala la cadena y el papel entra desde el foco
  app.cadena?.jala()
  e.velo(VELO.portada())
  camara.suelta(salto ? 0.9 : 1.6)
  luz(false)
  await espera(salto ? 260 : 460)
  termina()
  raiz.classList.add('recien')
  setTimeout(() => raiz.classList.remove('recien'), 2600)
  repon()
  return true
}
