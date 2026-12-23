/* Dibujar: la línea se acomoda, da la vuelta, se imprime en tinta, se va la luz del cuarto y se prende la suya */
import * as L from '../../motor/index.js'
import { app, cambiaMia, di, oye } from './app.js'
import { irA, luz, mideSecciones, repon } from './coreografia.js'
import { ENCUADRE } from './encuadres.js'
import { corre, pluma, trazador } from './pluma.js'
import { suena } from './sonido.js'
import { $, anima, calma, espera, manual, tope, vibra } from './util.js'

const zona = $('#zona')
const tinta = $('#tinta')
const cx = tinta.getContext('2d')
const PIEL = { textura: 'tejida', densidad: 90, relieve: 1.2, pliegue: 1, base: 'cilindro' }
let tocada = false
let eje = null // de dónde a dónde va la raya punteada

export function acomodaZona() {
  const e = app.escena
  if (!e) return
  // Donde cabe la lámpara más grande, con aire para el dedo. Se calcula con la cámara de la portada aunque ahorita esté en otro lado
  const [[x0], [x1, y1], [, yA], [, py], [vidrio], g0, g1] = e.supone(ENCUADRE.portada(), [[-125, 0], [125, 30], [0, 298], [66, L.ALTO_BASE.cilindro + 4], [30, 90], [0, 172], [0, 292]])
  eje = [g0, g1]
  const caja = { left: x0 + 'px', width: x1 - x0 + 'px', top: yA + 'px', height: y1 - yA + 'px', right: 'auto', bottom: 'auto' }
  Object.assign(zona.style, caja)
  Object.assign(tinta.style, caja)
  const k = Math.min(2, devicePixelRatio || 1)
  tinta.width = (x1 - x0) * k
  tinta.height = (y1 - yA) * k
  cx.setTransform(k, 0, 0, k, -x0 * k, -yA * k) // se dibuja en coordenadas de la ventana
  const p = $('#pista')
  p.style.bottom = y1 - py + 2 + 'px'
  p.style.right = 'auto'
  p.style.left = Math.max(vidrio + 9, x1 - p.offsetWidth) - x0 + 'px' // al lado del foco, nunca encima
  if (!app.dibujada && app.modo === 'normal') guia()
  else borra()
}
// Cambió lo que queda libre (otro título, otros botones, la letra que apenas llegó): el papel y la cámara se van juntos a su lugar
oye('hueco', () => {
  if (app.trazando) return
  acomodaZona()
  if (app.escena && app.aqui === 'portada' && app.modo === 'normal' && !app.ocupada) app.escena.encuadra(ENCUADRE.portada())
})
export const borra = () => {
  cx.save()
  cx.setTransform(1, 0, 0, 1, 0, 0)
  cx.clearRect(0, 0, tinta.width, tinta.height)
  cx.restore()
}

/** El eje punteado, como en un plano. */
export function guia(alfa = 1) {
  borra()
  if (!eje) return
  const [[x, y], [, ya]] = eje
  cx.save()
  cx.globalAlpha = 0.6 * alfa
  cx.strokeStyle = '#2a160b'
  cx.lineWidth = 1.6
  cx.setLineDash([9, 6, 2, 6])
  cx.beginPath()
  cx.moveTo(x, y)
  cx.lineTo(x + 0.6, ya)
  cx.stroke()
  cx.restore()
}

export function dice(texto) {
  const p = $('#pista')
  p.lastElementChild.textContent = texto
  p.style.opacity = 1
  guia()
}
export function titulo(texto) {
  const t = $('#titulo')
  if (t.textContent === texto) return
  t.classList.add('sale')
  setTimeout(() => {
    ponTitulo(texto)
    t.classList.remove('sale')
    mideSecciones()
  }, calma ? 0 : 230)
}
/** Un mensaje puede traer hasta 140 letras: entre más largo, más chico, para que le deje su lugar a la lámpara. */
export function ponTitulo(texto) {
  const t = $('#titulo')
  t.textContent = texto
  t.parentElement.style.setProperty('--chico', texto.length > 38 ? Math.max(0.46, Math.sqrt(38 / texto.length) * 0.96).toFixed(3) : 1)
}

trazador(zona, {
  puede: () => !app.ocupada && !app.dibujada && !!app.escena && app.modo === 'normal',
  alEmpezar() {
    app.trazando = tocada = true
    guia()
    $('#pista').style.opacity = 0
  },
  alMover(trazo, antes, adelante) {
    // se vuelve a pintar completa: así los puntos adivinados no dejan rastro
    guia()
    pluma(cx, trazo)
    if (adelante.length) pluma(cx, [trazo[trazo.length - 1], ...adelante], { alfa: 0.75 })
    suena.raya(trazo[trazo.length - 1].v || 0)
  },
  alTerminar(linea) {
    app.trazando = false
    suena.raya(0)
    const ys = linea.map((p) => p.y)
    if (Math.max(...ys) - Math.min(...ys) < 70) return dice('Te quedó muy corta, súbele un poco más.')
    if (app.duo) return di('mitad', aDiseno(linea))
    deLinea(linea)
  },
})

let vuelta = 0
/** La mano también decide: si fue rápida, costillas; si se detuvo, gajos; si se fue de lado, gira. */
function aDiseno(linea) {
  const mm = linea.map((p) => app.escena.aMundo(p.x, p.y))
  const media = linea.reduce((s, p) => s + (p.v || 0), 0) / linea.length
  const color = ['naranja', 'rosa', 'azul', 'gris', 'purpura', 'blanco'][vuelta++ % 6]
  const inclina = Math.abs(mm[mm.length - 1][0]) - Math.abs(mm[0][0])
  const lados = Math.abs(inclina) > 30 ? 4 + (vuelta % 3) : 0
  const piel = media > 1.15 ? { textura: 'costilla', densidad: 84 } : media < 0.28 ? { textura: 'gajo', densidad: 44, relieve: 2 } : {}
  return L.resuelve(L.desdeLinea(mm, { ...PIEL, colores: [color], lados, marca: lados ? 0.3 : 0.35, giro: lados ? tope(Math.round(inclina * 1.4) + 36 * Math.sign(inclina), -120, 120) : 0, ...piel }))
}
const deLinea = (linea) => nace(aDiseno(linea), { linea })

/** Una lámpara nueva. Con `linea`, la línea de la persona se acomoda y da la vuelta; sin ella, sale desde la base. */
export async function nace(d, { linea = null, texto = 'Esa lámpara no existía hace un minuto.' } = {}) {
  const e = app.escena
  app.ocupada = true
  tocada = true
  $('#pista').style.opacity = 0
  app.apagado = false
  app.padre = null
  app.autores = ''
  $('#titulo').classList.add('sale')
  e.luz(false)
  e.ponGiro(0)
  e.imprime(0, { ya: true })
  e.pon(d, { ms: 0 })
  tinta.style.visibility = ''
  const zb = L.ALTO_BASE[d.base]
  if (!calma) {
    const c = L.silueta(d, 60)
    const eje = e.proyecta(0, 0)[0]
    const lado = linea && linea.reduce((s, p) => s + p.x, 0) / linea.length < eje ? -1 : 1
    const alcanza = L.alcance(d, 0.5).max
    const orilla = Array.from(c.r, (r, i) => e.proyecta(r * lado * (d.lados || d.planta ? alcanza : 1), zb + c.y[i] - c.y0))
    if (linea) {
      // 1. la tinta se corre un poquito en la fibra y la línea se acomoda en su lugar
      const sem = linea.length
      await anima(230, (p) => {
        guia(1 - p)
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
      const [x, y] = e.proyecta(m.pos[k], zb + m.pos[k + 1], m.pos[k + 2])
      return { x, y, z: m.pos[k + 2] }
    })
    const columnas = Array.from({ length: N }, (_, i) => col(i))
    const i0 = lado < 0 ? N / 2 : 0
    await anima(820, (p) => {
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
  // 3. sale capa por capa, primero en tinta
  suena.imprime(true)
  e.imprime(1, { segundos: 1.7 })
  if (!calma) {
    await anima(1500, (p) => (tinta.style.opacity = 1 - Math.max(0, p * 1.6 - 0.6)))
    await e.listo()
  }
  suena.imprime(false)
  borra()
  tinta.style.opacity = 1
  await espera(340)
  // 4. se va la luz del cuarto… y se prende la lámpara
  app.dibujada = true
  cambiaMia(d)
  luz(true)
  suena.clic()
  vibra([12, 30, 18])
  ponTitulo(texto)
  await espera(260)
  $('#titulo').classList.remove('sale')
  $('#pie-antes').hidden = true
  $('#pie-despues').hidden = false
  zona.classList.add('hecha')
  await espera(500)
  app.ocupada = false
  repon()
  di('nacio', d)
}

export function denuevo({ sube = true } = {}) {
  app.dibujada = false
  app.duo = false
  app.modo = 'normal'
  zona.classList.remove('hecha')
  titulo('Dibuja una línea, se vuelve lámpara.')
  $('#pie-antes').hidden = false
  $('#pie-despues').hidden = true
  $('#pie-regalo')?.remove()
  dice('empieza aquí y sube')
  // desde otra parada se sube de corrido y la lámpara se despinta en el camino
  if (sube && app.aqui !== 'portada') return irA('portada')
  app.escena?.imprime(0, { ya: true })
  luz(false)
  repon()
  if (sube) irA('portada')
}
$('#otra').onclick = () => denuevo()
$('#redibuja').onclick = () => denuevo()

/** Si nadie dibuja, un lápiz rojo enseña cómo. */
export async function ensaya() {
  if (calma || !app.escena) return
  const linea = (v, k) => 62 + 34 * Math.sin(v * (5.4 - k * 1.1) + k * 0.7) * (1 - v * 0.35)
  for (let k = 0; k < 3; k++) {
    await espera(k ? 4200 : 1800)
    if (tocada || app.aqui !== 'portada' || document.hidden || app.modo !== 'normal' || app.ocupada) return
    const pts = Array.from({ length: 60 }, (_, i) => {
      const v = i / 59
      const [x, y] = app.escena.proyecta(linea(v, k), 56 + v * 196)
      return { x, y, g: 2.2 + Math.sin(v * 9) * 0.7 }
    })
    await anima(1500, (p) => {
      if (tocada) return
      guia()
      pluma(cx, pts.slice(0, Math.max(2, Math.round((p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2) * 60))), { color: '#8f1820' })
    })
    await espera(700)
    if (tocada) return
    await anima(400, (p) => {
      if (tocada) return
      guia()
      pluma(cx, pts, { color: '#8f1820', alfa: 1 - p })
    })
  }
}
export const yaTocaron = () => (tocada = true)
if (manual) tocada = true
