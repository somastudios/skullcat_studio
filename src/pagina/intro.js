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
  // Un tirón de red de más de cuatro décimas ya se nota: mejor se sigue de largo
  const atorada = new Promise((r) => {
    let t
    v.addEventListener('waiting', () => (t = setTimeout(() => r('atorada'), 420)))
    v.addEventListener('playing', () => clearTimeout(t))
    v.addEventListener('timeupdate', () => clearTimeout(t))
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
  await e.texturas
  // Mientras corre, abajo se deja listo todo lo que sigue. La escena no dibuja: la tarjeta es toda para el video
  await e.compila()
  e.ya()
  e.pausa(true)
  let como = peli() ? 'corre' : 'nada'
  if (!peli() && hay()) como = await Promise.race([cuando('playing').then(() => 'corre'), saltar, cuando('sin-peli').then(() => 'nada'), espera(2600).then(() => 'nada')])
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
