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
function pinta(c, gl, { titulo, abajo, noche, p, capa = 0 }) {
  c.drawImage(gl, 0, 0, W, H)
  c.textBaseline = 'top'
  if (capa) { // mientras se imprime, a mano y en tinta, por dónde va
    c.fillStyle = '#8f1820'
    c.font = '118px Mano, cursive'
    c.fillText(`capa ${capa.toLocaleString('es-MX')}`, 84, 214)
  }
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

/** Prepara el escenario. Regresa cómo sacar la foto y cómo hacer el video. */
export async function historia(d, { titulo, abajo, fps = 30 }) {
  const { crea } = await import('../escena/index.js')
  await Promise.all([document.fonts.load('700 100px Esténcil'), document.fonts.load('50px Texto'), document.fonts.load('118px Mano')])
  const capas = L.planea(L.resuelve(d)).capas
  const gl = document.createElement('canvas')
  gl.style.cssText = 'position:fixed;left:-9999px;top:0;width:540px;height:960px'
  document.body.append(gl)
  const e = crea(gl, { ruta: '../', manual: true, detalle: 1, fijo: [W, H] })
  if (!e) throw new Error('Este navegador no puede dibujarla en 3D.')
  await e.texturas
  e.pon(L.resuelve(d), { ms: 0 })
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

  // ── El video: nueve segundos. Se imprime en tinta, se va la luz, se prende y da la vuelta ──
  const T = 8.8
  let prendida = false
  const empieza = () => {
    prendida = false
    e.luz(false, { ya: true })
    e.imprime(0, { ya: true })
    e.ponGiro(-0.6)
    e.ya()
  }
  /** El cuadro del segundo `t`; `dt` es lo que pasó desde el anterior. */
  const cuadro = (t, dt) => {
    const va = Math.min(1, Math.max(0, (t - 0.25) / 2.9))
    if (t < 3.5) {
      e.imprime(va, { ya: true })
      e.ponGiro(-0.6 + t * 0.22)
    } else {
      if (!prendida) {
        prendida = true
        e.imprime(1, { ya: true })
        e.luz(true)
      }
      e.ponGiro(-0.6 + 3.5 * 0.22 + (t - 3.5) * 0.52)
    }
    e.cuadroManual(dt)
    pinta(c, gl, { titulo, abajo, noche: prendida ? 1 : 0, p: prendida ? (t - 3.8) / 0.9 : 0, capa: prendida ? 0 : Math.round(va * capas) })
  }
  /** Cuadro por cuadro: sale a treinta por segundo aunque el equipo sea lento, y nunca se traba. */
  async function deTabla(avance) {
    const { BufferTarget, CanvasSource, Mp4OutputFormat, Output, canEncodeVideo } = await import('mediabunny')
    if (!('VideoEncoder' in window) || !(await canEncodeVideo('avc', { width: W, height: H, bitrate: 1e7 }))) return null
    const fuente = new CanvasSource(lienzo, { codec: 'avc', bitrate: 1e7, keyFrameInterval: 2 })
    const sale = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() })
    sale.addVideoTrack(fuente, { frameRate: fps })
    await sale.start()
    empieza()
    const n = Math.round(T * fps)
    for (let i = 0; i < n; i++) {
      cuadro(i / fps, 1 / fps)
      await fuente.add(i / fps, 1 / fps)
      avance(i / n)
      if (i % 4 === 0) await new Promise((r) => setTimeout(r)) // que la pantalla respire
    }
    await sale.finalize()
    return { blob: new Blob([sale.target.buffer], { type: 'video/mp4' }), ext: 'mp4' }
  }
  /** Para los navegadores que no saben lo de arriba: se graba mientras corre. */
  const enVivo = (avance) => new Promise((listo, mal) => {
    const tipo = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => globalThis.MediaRecorder?.isTypeSupported(t))
    if (!tipo) return mal(new Error('Este navegador no graba video, prueba con Chrome.'))
    const m = new MediaRecorder(lienzo.captureStream(30), { mimeType: tipo, videoBitsPerSecond: 9e6 })
    const partes = []
    m.ondataavailable = (q) => q.data.size && partes.push(q.data)
    m.onstop = () => listo({ blob: new Blob(partes, { type: tipo.split(';')[0] }), ext: tipo.includes('mp4') ? 'mp4' : 'webm' })
    empieza()
    const t0 = performance.now()
    let antes = t0
    m.start()
    const paso = (ahora) => {
      const t = (ahora - t0) / 1000
      if (t > T) return m.stop()
      avance(t / T)
      cuadro(Math.max(0, t), Math.min(0.25, Math.max(0.001, (ahora - antes) / 1000)))
      antes = ahora
      requestAnimationFrame(paso)
    }
    requestAnimationFrame(paso)
  })
  /** `avance(p)` va de 0 a 1. */
  const video = async (avance = () => {}) => (await deTabla(avance).catch((x) => (console.warn(x), null))) || enVivo(avance)
  return { lienzo, foto, video, cierra }
}
