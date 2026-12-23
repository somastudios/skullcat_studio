/* El letrero que se pone junto a una lámpara: media carta a 300 puntos por pulgada, para llevarlo a la papelería.
   La lámpara está conectada al código: su cable llega hasta ahí. */
import qrcode from 'qrcode-generator'
import * as L from '../../motor/index.js'
import { trazaDibujo } from '../pagina/lamina.js'
import { SELLO } from '../comun/sello.js'

const W = 1650
const H = 2550
const TINTA = '#2a160b'
const ROJO = '#bf2630'

/** El código como un solo trazo, sin orilla. Regresa cuántos cuadritos mide. */
export function codigoQR(texto) {
  const q = qrcode(0, 'M')
  q.addData(texto)
  q.make()
  const n = q.getModuleCount()
  let d = ''
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (q.isDark(i, j)) d += `M${j} ${i}h1v1h-1z`
  return { n, d }
}

export async function letrero({ liga, dominio, diseno = L.PRIMERA }) {
  await Promise.all(['700 200px Esténcil', '100px Mano', '700 50px Texto'].map((f) => document.fonts.load(f, 'aá')))
  const lienzo = Object.assign(document.createElement('canvas'), { width: W, height: H })
  const c = lienzo.getContext('2d')
  c.fillStyle = '#fff'
  c.fillRect(0, 0, W, H)
  const pon = (t, x, y, f, color = TINTA, a = 'left') => {
    c.font = f
    c.textAlign = a
    c.fillStyle = color
    c.fillText(t, x, y)
  }
  // lo grande
  ;['Dibuja', 'una línea,', 'se vuelve', 'lámpara.'].forEach((t, i) => pon(t, 116, 338 + i * 219, '700 224px Esténcil, serif'))
  // el sello, de un solo color
  c.save()
  c.translate(1262, 150)
  c.rotate(0.1)
  c.scale(0.7, 0.7)
  c.fillStyle = ROJO
  c.fill(new Path2D(SELLO), 'evenodd')
  c.restore()
  // el código, abajo a la izquierda
  const { n, d } = codigoQR(liga)
  const lado = 680
  const [qx, qy] = [130, H - 210 - lado]
  // la lámpara, a la derecha y grande
  const piso = 1880
  const cx = 1205
  const m = L.medidas(diseno)
  const alto = 250 * Math.min(800 / m.alto, 630 / m.ancho)
  // su cable: sale de la base, da la vuelta por la mesa y entra al código
  c.strokeStyle = TINTA
  c.lineCap = c.lineJoin = 'round'
  c.lineWidth = 15
  c.beginPath()
  c.moveTo(cx + 60, piso - 10)
  c.bezierCurveTo(cx + 380, piso + 6, 1610, piso + 196, 1350, piso + 252)
  c.bezierCurveTo(1150, piso + 294, 1040, piso + 158, qx + lado + 118, piso + 180)
  c.stroke()
  // y su clavija
  const [ex, ey] = [qx + lado + 40, piso + 180]
  c.fillStyle = TINTA
  c.beginPath()
  c.roundRect(ex + 14, ey - 42, 80, 84, [16, 34, 34, 16])
  c.fill()
  c.fillRect(ex - 34, ey - 25, 50, 12)
  c.fillRect(ex - 34, ey + 13, 50, 12)
  // la sombra rayada en la mesa, como en la página
  c.lineWidth = 4
  c.globalAlpha = 0.5
  c.beginPath()
  for (let i = 0; i < 26; i++) {
    const y = piso - 34 + i * 4.4
    const a = Math.sqrt(Math.max(0, 1 - ((i - 13) / 13) ** 2)) * 290
    c.moveTo(cx - a * 0.7, y)
    c.lineTo(cx + a * 1.15, y + 2)
  }
  c.stroke()
  c.globalAlpha = 1
  trazaDibujo(c, diseno, cx, piso, alto, { fina: 1.25, gruesa: 3, meridianos: 24 })
  // el código va al final, sobre blanco limpio: tiene que leerse
  c.fillStyle = '#fff'
  c.fillRect(qx - 34, qy - 34, lado + 68, lado + 68)
  c.save()
  c.translate(qx, qy)
  c.scale(lado / n, lado / n)
  c.fillStyle = '#000'
  c.fill(new Path2D(d))
  c.restore()
  // la nota a mano, con su flecha
  pon('apunta aquí', 960, 2290, '132px Mano, cursive', '#8f1820')
  pon('tu cámara', 990, 2392, '132px Mano, cursive', '#8f1820')
  c.strokeStyle = '#8f1820'
  c.lineWidth = 8
  c.beginPath()
  c.moveTo(944, 2330)
  c.quadraticCurveTo(904, 2352, 872, 2326)
  c.moveTo(900, 2302)
  c.lineTo(870, 2326)
  c.lineTo(898, 2356)
  c.stroke()
  pon(dominio, 130, H - 96, '700 50px Texto, sans-serif')
  pon('Skullcat Studio, Ciudad Guzmán', W - 120, H - 96, '400 44px Texto, sans-serif', TINTA, 'right')
  return new Promise((r) => lienzo.toBlob(r, 'image/png'))
}
