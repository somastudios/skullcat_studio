/* La lámpara en vivo: se para sobre la hoja del pueblo, encima del foco pelón
   Las de las demás hojas ya vienen en la foto. Esta es la que dibujas tú, o una nueva que haya subido el estudio, así que se imprime
   aquí mismo. Su motor pesa más que toda la página, y por eso se trae hasta que hace falta. */
import { suena } from './sonido.js'
import { app, di, disenoDe, oye } from './app.js'
import { PUEBLO, enVivo, luz, rampa, tine } from './coreografia.js'
import { $, calma, espera, kiosco, ligera, manual, pide, raiz } from './util.js'

const lienzo = $('#escena')
let trae = null
let viendo = null

/** Trae el motor una sola vez. Sin tarjeta de video regresa null y la página sigue con pura tinta. */
export function traeMotor() {
  return (trae ??= pide.has('sin3d') || ligera() ? Promise.resolve(null) : (async () => {
    const [{ crea }, { hazCiudad }] = await Promise.all([import('../escena/index.js'), import('../escena/ciudad.js')])
    const e = crea(lienzo, { solo: true, quieto: calma, conPolilla: !kiosco, manual: manual || pide.has('a-mano'), alPintar: (q) => di('pinta', q) })
    if (!e) return null
    app.escena = e
    e.cuarto(0)
    e.luz(true, { ya: true })
    e.imprime(0, { ya: true })
    e.sitio(donde())
    e.pausa(true)
    app.ciudad = hazCiudad(e)
    app.ciudad.vuela(app.vuelo || 0, { ya: true }) // si tocaste la pestaña del gato, llegaste antes que ella
    await Promise.race([e.compila(), espera(5000)])
    di('motor', e)
    return e
  })().catch((x) => {
    console.warn('Sin motor:', x.message)
    trae = null // si fue la red, se vuelve a intentar
    return null
  }))
}
const donde = () => (app.cuaderno ? { lado: app.cuaderno.lado, ...app.cuaderno.sitio } : null)

/** La lámpara se ve nomás cuando su hoja ya está puesta. */
export function sigueAlCuaderno(q) {
  if (!app.cuaderno) return
  // la foto de arranque se queda hasta que el cuaderno de verdad ya tiene algo que enseñar
  if (!sigueAlCuaderno.lista && app.cuaderno.lista) raiz.classList.toggle('hay-cuaderno', (sigueAlCuaderno.lista = true))
  // lo escrito a lápiz sobre la hoja solo se ve cuando la hoja ya está puesta
  const quieta = q.quieta
  if (quieta !== sigueAlCuaderno.quieta) raiz.classList.toggle('asentada', (sigueAlCuaderno.quieta = quieta))
  // las letras las alumbra la lámpara: a oscuras no se leen, y llegan cuando ella se prende
  const oscuro = !quieta && q.luz < 0.3 && q.dia < 0.3
  if (oscuro !== sigueAlCuaderno.oscuro) raiz.classList.toggle('a-oscuras', (sigueAlCuaderno.oscuro = oscuro))
  const nace = q.nace // la portada se está prendiendo por primera vez: los botones salen cuando ya dijo todo su nombre
  if (q.letras > (sigueAlCuaderno.letras || 0)) {
    suena.letra(q.letras)
    if (q.letras === 14) setTimeout(() => suena.ronronea(), 620)
  }
  sigueAlCuaderno.letras = q.letras
  if (nace !== sigueAlCuaderno.nace) raiz.classList.toggle('naciendo', (sigueAlCuaderno.nace = nace))
  // con el sol adentro, las pestañas y la etiqueta dejan de agarrar la luz de la lámpara
  const deDia = q.dia > 0.4
  if (deDia !== Boolean(app.deDia)) {
    app.deDia = deDia
    raiz.classList.toggle('de-dia', deDia)
    tine()
  }
  const cerca = q.puesta && q.hoja === PUEBLO
  const si = Boolean(viendo && cerca && ['normal', 'regalo'].includes(app.modo))
  if (si !== sigueAlCuaderno.si) {
    sigueAlCuaderno.si = si
    raiz.classList.toggle('en-vivo', si)
    if (!si) {
      app.escena?.sol(0, 0)
      app.escena?.regula(1)
    }
    app.escena?.pausa(!si && app.aqui !== 'gato' && app.modo === 'normal')
  }
  if (si && app.escena) {
    const s = donde()
    const k = `${s.lado}${s.x.toFixed(1)},${s.y.toFixed(1)},${s.w.toFixed(1)}`
    if (k !== sigueAlCuaderno.k) {
      sigueAlCuaderno.k = k
      app.escena.sitio(s)
    }
    app.escena.sol(q.dia, q.sol)
    app.escena.regula(q.luz)
  }
}
const colorDe = (d) => rampa(d.colores[Math.floor((d.colores.length - 1) / 2)])
export function pintaPueblo(d, op) {
  app.cuaderno?.color(PUEBLO, d ? colorDe(d) : 'blanco', op)
  if (app.aqui === 'tuya') tine()
}

/** Pone una lámpara sobre la hoja. `nace`: sale desde la base en lugar de cambiar de forma. */
export async function muestra(d, { ms = 900, segundos = 1.2, ya = false } = {}) {
  const e = await traeMotor()
  if (!e || !d) return null
  const estaba = viendo && e.impreso > 0.5
  viendo = d
  e.sitio(donde())
  e.fondo(0)
  e.cuarto(0)
  e.luz(true, { ya: true })
  if (app.apagado) e.foquito(false, { ya: true })
  if (!estaba) {
    e.ponGiro(0.3)
    e.imprime(0, { ya: true })
  }
  e.pon(d, { ms: estaba && !ya ? ms : 0 })
  app.cuaderno?.despierta()
  e.pausa(false)
  e.imprime(1, { ya, segundos })
  pintaPueblo(d, { ya: ya || !estaba })
  return e
}
export function quita({ ya = false } = {}) {
  viendo = null
  app.escena?.imprime(0, { ya: true })
  raiz.classList.remove('en-vivo')
  sigueAlCuaderno.si = false
  pintaPueblo(null, { ya })
}
export const seVe = () => viendo
/** Para dibujar desde arriba, verla en tu cuarto o dejarla en el buró: el motor pone su propio fondo, sin el cuaderno. */
export function aSolas(si) {
  const e = app.escena
  raiz.classList.toggle('a-solas', si)
  if (si) e.sol(0, 0)
  e.sitio(si ? null : donde())
  e.fondo(si ? 1 : 0)
  e.cuarto(si ? 1 : 0)
  e.pausa(false)
  if (app.cuaderno) app.cuaderno.oculta = si
}

// Al llegar a una hoja de estas se pone su lámpara; al irse, se quita
oye('cerca', async (id) => {
  if (!enVivo(id) || app.modo !== 'normal') return
  if (id === 'tuya' && !app.dibujada) {
    if (viendo) quita()
    app.cuaderno?.preparaPueblo()
    return void setTimeout(traeMotor, 700) // cuando la hoja ya se asentó: abrirlo ocupa al celular un momento
  }
  const d = id === 'tuya' ? app.mio : disenoDe(id)
  if (!d) return void (viendo && quita()) // una que solo trae fotos: su hoja no enseña la de alguien más
  const e = await traeMotor()
  if (e && app.aqui === id && viendo !== d) await muestra(d)
})
oye('llega', (id) => {
  if (!enVivo(id) && viendo) quita()
  if (app.apagado && id !== 'gato' && app.modo === 'normal') luz(true)
  if (id === 'gato') traeMotor().then((e) => {
    if (!e || app.aqui !== 'gato') return
    e.sitio(null)
    e.fondo(1)
    e.imprime(1, { ya: true })
    e.pausa(false)
  })
  else if (app.escena && app.modo === 'normal') {
    app.escena.fondo(0)
    app.escena.pausa(!viendo)
  }
})
