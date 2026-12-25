/* Dibujar: la línea se acomoda en la hoja, da la vuelta, se imprime y se prende. Y alrededor se para un pueblo */
import * as L from '../../motor/index.js'
import { app, cambiaMia, di, oye } from './app.js'
import { irA, luz, tine } from './coreografia.js'
import { aMundo, proyecta } from './encuadres.js'
import { trazaDibujo } from './lamina.js'
import { corre, pluma, trazador } from './pluma.js'
import { suena } from './sonido.js'
import { $, ancha, anima, calma, cm, duracion, espera, manual, raiz, tope, vibra } from './util.js'
import { muestra, quita, traeMotor } from './vivo.js'

const zona = $('#zona')
const tinta = $('#tinta')
const cx = tinta.getContext('2d')
const PIEL = { textura: 'tejida', densidad: 90, relieve: 1.2, pliegue: 1, base: 'cilindro' }
const DICE = { titulo: 'Dibuja la tuya', abajo: 'Dibuja un solo lado, de abajo hacia arriba. Nosotros la giramos y sale completa.' }
let tocada = false
/** La hoja ya se acabó de voltear. */
const puesta = () => raiz.classList.contains('asentada')

/** El papel para dibujar queda justo donde cabe la lámpara más grande. */
export function acomodaZona() {
  if (!app.cuaderno) return
  const P = (x, y) => proyecta(x, y, 0, app.cuaderno.base) // con la lupa puesta la hoja se ve más grande, pero el papel para dibujar es el de siempre
  const [x0] = P(-122, 0)
  const [x1, y1] = P(122, 20)
  const [, yA] = P(0, 296)
  const [, py] = P(66, L.ALTO_BASE.cilindro + 14)
  const [libre] = P(40, 90) // a un lado del foco
  const caja = { left: x0 + 'px', width: x1 - x0 + 'px', top: yA + 'px', height: y1 - yA + 'px' }
  Object.assign(zona.style, caja)
  const k = Math.min(2, devicePixelRatio || 1)
  tinta.width = (x1 - x0) * k
  tinta.height = (y1 - yA) * k
  cx.setTransform(k, 0, 0, k, -x0 * k, -yA * k) // se dibuja en coordenadas de la ventana
  const p = $('#pista')
  p.style.bottom = y1 - py + 2 + 'px'
  p.style.left = libre - x0 + 'px'
  p.style.fontSize = Math.min(ancha() ? 38 : 34, (Math.min(innerWidth - 6, x1 - 8) - libre) / 2.5) + 'px' // que quepa en el papel: afuera es de noche y no se lee
}
/** La lámpara dibujada sobre su base, para cuando el motor no llega. */
export function aTinta(d) {
  const [x, piso] = proyecta(0, 0)
  borra()
  trazaDibujo(cx, d, x, piso, piso - proyecta(0, 250)[1], { fina: 0.8, gruesa: 2.2 })
}
export const borra = () => {
  cx.save()
  cx.setTransform(1, 0, 0, 1, 0, 0)
  cx.clearRect(0, 0, tinta.width, tinta.height)
  cx.restore()
}
export function dice(texto) {
  const p = $('#pista')
  $('span', p).textContent = texto
  p.style.opacity = 1
  borra()
}
/** Lo que se lee abajo de la hoja: un título y una línea. */
export function titulo(texto, abajo = '', { recado = false } = {}) {
  const q = $('#tuya .pie')
  const pon = () => {
    $('#t-tuya').textContent = texto
    // lo que alguien te escribió va a mano, y si es largo en letra más chica: la lámpara no se tapa
    $('#t-tuya').classList.toggle('recado', recado)
    $('#t-tuya').classList.toggle('largo', recado && texto.length > 62)
    $('#tuya-dice').textContent = abajo
    q.classList.remove('cambia')
  }
  if (calma) return pon()
  q.classList.add('cambia')
  setTimeout(pon, 200)
}

trazador(zona, {
  puede: () => puesta() && !app.ocupada && !app.dibujada && !!app.cuaderno && app.modo === 'normal' && app.aqui === 'tuya',
  alEmpezar() {
    app.trazando = tocada = true
    app.cuaderno.sinSombra = true
    borra()
    traeMotor()
    $('#pista').style.opacity = 0
  },
  alMover(trazo, antes, adelante) {
    // se vuelve a pintar completa: así los puntos adivinados no dejan rastro
    borra()
    pluma(cx, trazo)
    if (adelante.length) pluma(cx, [trazo[trazo.length - 1], ...adelante], { alfa: 0.75 })
    suena.raya(trazo[trazo.length - 1].v || 0)
  },
  alTerminar(linea) {
    app.trazando = false
    app.cuaderno.sinSombra = false
    suena.raya(0)
    const ys = linea.map((p) => p.y)
    if (Math.max(...ys) - Math.min(...ys) < 60) return dice('te quedó muy corta, súbele más')
    if (app.duo) return di('mitad', aDiseno(linea))
    nace(aDiseno(linea), { linea })
  },
})

let vuelta = 0
/** La mano también decide: si fue rápida, costillas; si se detuvo, gajos; si se fue de lado, gira. */
function aDiseno(linea) {
  const mm = linea.map((p) => aMundo(p.x, p.y))
  const media = linea.reduce((s, p) => s + (p.v || 0), 0) / linea.length
  const color = ['naranja', 'rosa', 'azul', 'purpura', 'blanco', 'gris'][vuelta++ % 6]
  const inclina = Math.abs(mm[mm.length - 1][0]) - Math.abs(mm[0][0])
  const lados = Math.abs(inclina) > 30 ? 4 + (vuelta % 3) : 0
  const piel = media > 1.15 ? { textura: 'costilla', densidad: 84 } : media < 0.28 ? { textura: 'gajo', densidad: 44, relieve: 2 } : {}
  return L.resuelve(L.desdeLinea(mm, { ...PIEL, colores: [color], lados, marca: lados ? 0.3 : 0.35, giro: lados ? tope(Math.round(inclina * 1.4) + 36 * Math.sign(inclina), -120, 120) : 0, ...piel }))
}

/** Una lámpara nueva. Con `linea`, la línea de la persona se acomoda y da la vuelta; sin ella, sale desde la base. */
export async function nace(d, { linea = null, texto = 'Hace un minuto no existía', abajo } = {}) {
  if (app.aqui !== 'tuya') irA('tuya', { ya: true })
  app.ocupada = true
  tocada = true
  const motor = traeMotor()
  if (app.apagado) luz(true)
  $('#pista').style.opacity = 0
  app.padre = null
  app.autores = ''
  $('#tuya .pie').classList.add('cambia')
  const zb = L.ALTO_BASE[d.base]
  if (!calma && app.cuaderno) {
    const c = L.silueta(d, 60)
    const eje = proyecta(0, 0)[0]
    const lado = linea && linea.reduce((s, p) => s + p.x, 0) / linea.length < eje ? -1 : 1
    const alcanza = L.alcance(d, 0.5).max
    const orilla = Array.from(c.r, (r, i) => proyecta(r * lado * (d.lados || d.planta ? alcanza : 1), zb + c.y[i] - c.y0))
    if (linea) {
      // 1. la tinta se corre un poquito en la fibra y la línea se acomoda en su lugar
      const sem = linea.length
      await anima(210, (p) => {
        borra()
        pluma(cx, linea)
        corre(cx, linea, 1 - (1 - p) ** 3, sem)
      })
      const pts = linea[0].y < linea[linea.length - 1].y ? [...linea].reverse() : linea
      const largos = [0]
      for (let i = 1; i < pts.length; i++) largos.push(largos[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y))
      const en = (t) => {
        const q = t * largos[largos.length - 1]
        const i = Math.max(1, largos.findIndex((v) => v >= q))
        const k = (q - largos[i - 1]) / (largos[i] - largos[i - 1] || 1)
        return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k }
      }
      const de = orilla.map((_, i) => en(i / (orilla.length - 1)))
      await anima(300, (p) => {
        const q = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2
        borra()
        pluma(cx, orilla.map(([x, y], i) => ({ x: de[i].x + (x - de[i].x) * q, y: de[i].y + (y - de[i].y) * q, g: 3.4 })))
      })
    }
    // 2. da la vuelta y deja sus huellas: toma vuelo, se pasa tantito y se asienta
    suena.papel()
    const N = 26
    const m = L.superficie(d, { nu: N, nv: 26 })
    const col = (i) => Array.from({ length: 27 }, (_, j) => {
      const k = (j * N + (((i % N) + N) % N)) * 3
      const [x, y] = proyecta(m.pos[k], zb + m.pos[k + 1], m.pos[k + 2])
      return { x, y, z: m.pos[k + 2] }
    })
    const columnas = Array.from({ length: N }, (_, i) => col(i))
    const i0 = lado < 0 ? N / 2 : 0
    await anima(780, (p) => {
      const q = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2
      borra()
      const hasta = q * N
      for (let k = 0; k < Math.floor(hasta); k++) {
        const c1 = columnas[(i0 + k * lado + N * 4) % N]
        cx.globalAlpha = c1[13].z > 0 ? 0.62 : 0.24
        pluma(cx, c1.map((v) => ({ ...v, g: 1 })))
      }
      cx.globalAlpha = 1
      const f = Math.floor(hasta)
      const a = columnas[(i0 + f * lado + N * 4) % N]
      const b = columnas[(i0 + (f + 1) * lado + N * 4) % N]
      pluma(cx, a.map((v, j) => ({ x: v.x + (b[j].x - v.x) * (hasta - f), y: v.y + (b[j].y - v.y) * (hasta - f), g: 3.2 })))
    })
    vibra(8)
  }
  // 3. sale capa por capa sobre su base
  app.dibujada = true // desde aquí ya existe: si giran el celular a media impresión, no se quita
  cambiaMia(d)
  const e = await motor
  if (e) {
    quita({ ya: true })
    suena.imprime(true)
    await muestra(d, { segundos: 1.5 })
    if (!calma) {
      await anima(1300, (p) => (tinta.style.opacity = 1 - Math.max(0, p * 1.5 - 0.5)))
      await Promise.race([e.listo(), espera(4000)]) // si se van de la hoja el motor descansa y nunca avisa
    }
    suena.imprime(false)
    borra()
    tinta.style.opacity = 1
  }
  // 4. un golpe de luz, y el pueblo se para a su alrededor
  tine()
  e?.parpadea()
  suena.clic()
  vibra([12, 30, 18])
  app.cuaderno?.pueblo(true)
  $('#pie-antes').hidden = true
  $('#pie-despues').hidden = false
  zona.classList.add('hecha')
  const p = L.planea(app.mio)
  titulo(texto, abajo ?? `Mide ${cm(L.medidas(app.mio).alto)} cm y tarda ${duracion(p.segundos)} en imprimirse.`)
  await espera(500)
  app.ocupada = false
  di('nacio', d)
}

/** Otra vez la hoja en blanco: el pueblo se dobla y la lámpara se despinta. */
export function denuevo({ sube = true } = {}) {
  app.dibujada = false
  app.duo = false
  app.modo = 'normal'
  app.cierraTaller?.()
  zona.classList.remove('hecha')
  titulo(DICE.titulo, DICE.abajo)
  $('#pie-antes').hidden = false
  $('#pie-despues').hidden = true
  dice('empieza aquí y sube')
  app.cuaderno?.pueblo(false)
  quita()
  tine()
  if (sube) irA('tuya')
}
$('#otra').onclick = () => denuevo()
$('#redibuja').onclick = () => denuevo()
oye('parte', (d) => {
  if (app.dibujada) muestra(d)
  else {
    app.dibujada = true
    $('#pie-antes').hidden = true
    $('#pie-despues').hidden = false
    $('#pista').style.opacity = 0
    zona.classList.add('hecha')
    titulo('Ahora cámbiale algo', 'La línea, el color, el tamaño, lo que quieras.')
    if (app.aqui === 'tuya') muestra(d).then(() => app.cuaderno?.pueblo(true))
  }
})

/** Si nadie dibuja, un lápiz rojo enseña cómo. */
async function ensaya() {
  if (calma || !app.cuaderno || ensaya.va) return
  ensaya.va = true
  const sigue = () => puesta() && !tocada && app.aqui === 'tuya' && !document.hidden && app.modo === 'normal' && !app.ocupada
  const linea = (v, k) => 62 + 34 * Math.sin(v * (5.4 - k * 1.1) + k * 0.7) * (1 - v * 0.35)
  for (let k = 0; k < 3; k++) {
    await espera(k ? 9400 : 1100) // entre una vez y otra pasa la sombra del gato
    while (!puesta() && app.aqui === 'tuya') await espera(250)
    if (!sigue()) break
    const pts = Array.from({ length: 60 }, (_, i) => {
      const v = i / 59
      const [x, y] = proyecta(linea(v, k), 56 + v * 196)
      return { x, y, g: 2.2 + Math.sin(v * 9) * 0.7 }
    })
    app.cuaderno.sinSombra = true
    $('#pista').classList.add('mira') // la nota se quita mientras el lápiz enseña: van en el mismo lugar
    await espera(220)
    await anima(1400, (p) => {
      if (!sigue()) return
      borra()
      pluma(cx, pts.slice(0, Math.max(2, Math.round((p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2) * 60))), { color: '#8f1820' })
    })
    await espera(600)
    if (!sigue()) break
    await anima(360, (p) => {
      if (!sigue()) return
      borra()
      pluma(cx, pts, { color: '#8f1820', alfa: 1 - p })
    })
    $('#pista').classList.remove('mira')
    app.cuaderno.sinSombra = false
    app.cuaderno.llamaSombra(0.6)
  }
  $('#pista').classList.remove('mira')
  if (!app.trazando) app.cuaderno.sinSombra = false
  if (!app.trazando && !app.dibujada && !app.ocupada) borra()
  ensaya.va = false
}
oye('llega', (id) => id === 'tuya' && ensaya())
export const yaTocaron = () => (tocada = true)
if (manual) tocada = true
