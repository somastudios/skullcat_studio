/* La historia de Instagram, ya armada: la lámpara se imprime en tinta, se va la luz, se prende y da la vuelta */
import * as L from '../../motor/index.js'
import { SELLO } from '../comun/sello.js'

const W = 1080
const H = 1920
const sello = new Path2D(SELLO)

function letra(c, t, x, y, max, tam, familia, alto = 1) {
  c.font = `700 ${tam}px ${familia}`
  const palabras = t.split(/\s+/)
  const lineas = ['']
  for (const p of palabras) {
    const q = (lineas[lineas.length - 1] + ' ' + p).trim()
    if (c.measureText(q).width > max && lineas[lineas.length - 1]) lineas.push(p)
    else lineas[lineas.length - 1] = q
  }
  lineas.forEach((l, i) => c.fillText(l, x, y + i * tam * alto))
  return lineas.length * tam * alto
}
function pinta(c, gl, { titulo, abajo, noche, p }) {
  c.drawImage(gl, 0, 0, W, H)
  c.textBaseline = 'top'
  const g = c.createLinearGradient(0, 0, W, 0)
  if (noche > 0.5) {
    g.addColorStop(0, '#f8e2ba')
    g.addColorStop(1, '#f0a05c')
    c.fillStyle = g
  } else c.fillStyle = '#2a160b'
  c.globalAlpha = Math.min(1, Math.max(0, p * 3))
  letra(c, titulo, 84, 210, W - 168, 132, 'Esténcil, serif', 0.98)
  c.globalAlpha = Math.min(1, Math.max(0, p * 3 - 1))
  c.fillStyle = noche > 0.5 ? '#f8e9ca' : '#2a160b'
  letra(c, abajo, 84, H - 330, W - 330, 50, 'Texto, sans-serif', 1.2)
  c.save()
  c.translate(W - 236, H - 350)
  c.rotate(-0.12)
  c.scale(0.4, 0.4)
  c.fillStyle = '#c62731'
  c.fill(sello, 'evenodd')
  c.restore()
  c.globalAlpha = 1
}

/** Prepara el escenario. Regresa cómo sacar la foto y cómo grabar el video. */
export async function historia(d, { titulo, abajo }) {
  const { crea } = await import('../escena/index.js')
  await Promise.all([document.fonts.load('700 100px Esténcil'), document.fonts.load('50px Texto')])
  const gl = document.createElement('canvas')
  gl.style.cssText = 'position:fixed;left:-9999px;top:0;width:540px;height:960px'
  document.body.append(gl)
  const e = crea(gl, { ruta: '../', manual: true, detalle: 1 })
  if (!e) throw new Error('Este navegador no puede dibujarla en 3D.')
  e.gl.setPixelRatio(2)
  await e.texturas
  const dis = L.resuelve(d)
  e.pon(dis, { ms: 0 })
  e.encuadra({ x: 0, y: -0.045, zoom: 1.02 }, true)
  e.velo({ arriba: 0.34, abajo: 0.26, fuerza: 0.75 })
  const lienzo = Object.assign(document.createElement('canvas'), { width: W, height: H })
  const c = lienzo.getContext('2d')
  const cierra = () => {
    e.pausa(true)
    e.gl.dispose()
    e.gl.forceContextLoss()
    gl.remove()
  }
  const foto = async () => {
    e.luz(true, { ya: true })
    e.imprime(1, { ya: true })
    e.ponGiro(0.35)
    e.ya()
    pinta(c, gl, { titulo, abajo, noche: 1, p: 1 })
    return new Promise((r) => lienzo.toBlob(r, 'image/jpeg', 0.92))
  }
  /** Ocho segundos y medio. `avance(p)` va de 0 a 1. */
  const video = (avance = () => {}) => new Promise((listo, mal) => {
    const tipo = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => globalThis.MediaRecorder?.isTypeSupported(t))
    if (!tipo) return mal(new Error('Este navegador no graba video, prueba con Chrome.'))
    const flujo = lienzo.captureStream(30)
    const m = new MediaRecorder(flujo, { mimeType: tipo, videoBitsPerSecond: 9e6 })
    const partes = []
    m.ondataavailable = (q) => q.data.size && partes.push(q.data)
    m.onstop = () => listo({ blob: new Blob(partes, { type: tipo.split(';')[0] }), ext: tipo.includes('mp4') ? 'mp4' : 'webm' })
    e.luz(false, { ya: true })
    e.imprime(0, { ya: true })
    e.ponGiro(-0.6)
    e.ya()
    const T = 8600
    const t0 = performance.now()
    let prendida = false
    m.start()
    const paso = (t) => {
      const q = t - t0
      if (q > T) return m.stop()
      avance(q / T)
      const imp = Math.min(1, Math.max(0, (q - 300) / 3000))
      if (q < 3700) {
        e.imprime(imp, { ya: true })
        e.ponGiro(-0.6 + q * 0.00022)
      } else {
        if (!prendida) {
          prendida = true
          e.imprime(1, { ya: true })
          e.luz(true)
        }
        e.ponGiro(-0.6 + 3700 * 0.00022 + (q - 3700) * 0.00052)
      }
      e.cuadroManual(1 / 30)
      pinta(c, gl, { titulo, abajo, noche: prendida ? 1 : 0, p: prendida ? (q - 3900) / 900 : 0 })
      requestAnimationFrame(paso)
    }
    requestAnimationFrame(paso)
  })
  return { lienzo, foto, video, cierra }
}
