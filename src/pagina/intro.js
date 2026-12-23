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
  const v = $('video', caja)
  const e = app.escena
  const termina = () => {
    raiz.classList.remove('intro', 'intro-corre')
    caja.hidden = true
    v.removeAttribute('src')
    memoria.pon('intro', 1)
    document.body.style.overflow = ''
    app.ocupada = false
  }
  if (!raiz.classList.contains('intro')) return false
  // La película ya está corriendo: la echó a andar index.html, antes de que esto cargara
  const acabo = v.ended ? Promise.resolve() : new Promise((r) => v.addEventListener('ended', r, { once: true }))
  let salto = false
  const saltar = new Promise((r) => {
    const f = () => {
      salto = true
      r()
    }
    caja.onclick = f
    addEventListener('keydown', f, { once: true })
    addEventListener('wheel', f, { once: true, passive: true })
    addEventListener('touchmove', f, { once: true, passive: true })
  })
  if (!e) {
    await Promise.race([acabo, saltar, espera(6500)])
    caja.classList.add('sale')
    await espera(200)
    return termina(), false
  }
  app.ocupada = true
  document.body.style.overflow = 'hidden'
  scrollTo(0, 0)
  const cual = caja.classList.contains('horizontal') ? 'horizontal' : 'vertical'
  const T = TOMAS[cual]
  // El último cuadro de la película, ya en vivo, esperando abajo
  e.pon(PRIMERA, { ms: 0 })
  e.imprime(1, { ya: true })
  e.luz(true, { ya: true })
  const suelta = e.cine({ ancho: T.ancho, alto: T.alto, encuadre: T.encuadre })
  e.velo(VELO.portada())
  e.gato({ ...T.gato, fuerza: 0.86, suave: 0.075, ya: true })
  await e.texturas
  e.ya()
  const corre = () => raiz.classList.contains('intro-corre')
  const va = corre() || (await Promise.race([new Promise((r) => v.addEventListener('playing', () => r(true), { once: true })), saltar.then(() => false), espera(3500).then(() => false)]))
  if (va) await Promise.race([saltar, acabo, espera(9000)])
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
