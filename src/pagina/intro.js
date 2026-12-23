/* La intro: una película hecha en Blender que termina justo donde empieza la página
   Abajo ya está la escena de verdad, con la misma cámara y la misma luz. Hay un bajón de luz, y cuando regresa ya
   no es una película. La sombra del gato tampoco está. */
import { PRIMERA } from '../../motor/index.js'
import { app } from './app.js'
import { luz, repon } from './coreografia.js'
import { TOMAS, VELO } from './encuadres.js'
import { $, espera, memoria, raiz } from './util.js'

export async function intro() {
  const caja = $('#intro')
  const e = app.escena
  const termina = () => {
    raiz.classList.remove('intro', 'intro-corre')
    caja.hidden = true
    caja.querySelector('video').removeAttribute('src')
    memoria.pon('intro', 1)
    document.body.style.overflow = ''
    app.ocupada = false
  }
  if (!raiz.classList.contains('intro')) return false
  if (!e) return termina(), false
  app.ocupada = true
  document.body.style.overflow = 'hidden'
  scrollTo(0, 0)
  const cual = innerWidth / innerHeight > 0.86 ? 'horizontal' : 'vertical'
  const T = TOMAS[cual]
  const v = $('video', caja)
  caja.hidden = false
  caja.className = cual
  let salto = false
  const saltar = new Promise((r) => {
    const f = () => {
      salto = true
      r()
    }
    $('#saltar').onclick = f
    caja.addEventListener('click', f, { once: true })
    addEventListener('keydown', f, { once: true })
    addEventListener('wheel', f, { once: true, passive: true })
    addEventListener('touchmove', f, { once: true, passive: true })
  })
  // El último cuadro de la película, ya en vivo, esperando abajo
  e.pon(PRIMERA, { ms: 0 })
  e.imprime(1, { ya: true })
  e.luz(true, { ya: true })
  const suelta = e.cine({ ancho: T.ancho, alto: T.alto, encuadre: T.encuadre })
  e.velo(VELO.portada())
  e.gato({ ...T.gato, fuerza: 0.86, suave: 0.075, ya: true })
  await e.texturas
  e.ya()
  const puede = v.canPlayType('video/webm; codecs="av01.0.05M.08"') ? 'webm' : 'mp4'
  v.src = `./intro/${cual}.${puede}`
  const empezo = new Promise((r) => {
    v.addEventListener('playing', () => r(true), { once: true })
    v.addEventListener('error', () => {
      if (puede === 'webm' && !v.dataset.otra) {
        v.dataset.otra = '1'
        v.src = `./intro/${cual}.mp4`
        v.play().catch(() => r(false))
      } else r(false)
    })
  })
  v.play().catch(() => {})
  const va = await Promise.race([empezo, saltar.then(() => false), espera(3500).then(() => false)])
  if (va) {
    raiz.classList.add('intro-corre')
    await Promise.race([saltar, new Promise((r) => v.addEventListener('ended', r, { once: true })), espera(9000)])
  }
  // El corte. Un bajón de luz lo tapa.
  e.parpadea()
  caja.classList.add('sale')
  await espera(salto ? 60 : 150)
  e.gato({ ...T.gato, fuerza: 0, ya: true })
  await espera(salto ? 200 : 820)
  caja.hidden = true
  // Se jala la cadena, regresa el día, y la lámpara se borra para que dibujes la tuya
  app.cadena?.jala()
  luz(false)
  suelta.suelta(salto ? 0.7 : 1.5)
  await espera(salto ? 120 : 620)
  e.imprime(0, { segundos: salto ? 0.6 : 1.5 })
  await e.listo()
  termina()
  repon({ ya: true })
  return true
}
