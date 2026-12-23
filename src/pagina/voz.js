/* Con una voz: el volumen es la silueta, el tono los lados. Y la luz se mueve al oírla. */
import * as L from '../../motor/index.js'
import { app, cambiaMia } from './app.js'
import { nace } from './dibujo.js'
import { $, $$, calma } from './util.js'

const dv = $('#voz')
const dice = (t) => ($('#voz-dice').textContent = t)
let desde = 'portada'
$$('[data-voz]').forEach((b) => (b.onclick = () => {
  desde = app.aqui
  dice('')
  onda([])
  dv.showModal()
}))

function onda(m) {
  const c = $('#onda-voz').getContext('2d')
  c.clearRect(0, 0, 640, 150)
  c.strokeStyle = '#2a160b'
  c.lineWidth = 3
  c.lineCap = 'round'
  c.beginPath()
  for (let i = 0; i < 80; i++) {
    const a = Math.floor((i / 80) * m.length)
    const b = Math.floor(((i + 1) / 80) * m.length)
    let x = 0
    for (let k = a; k < b; k += 8) x = Math.max(x, Math.abs(m[k]))
    const h = 2 + Math.min(1, x * 1.8) * 68
    c.moveTo(6 + i * 8, 75 - h)
    c.lineTo(6 + i * 8, 75 + h)
  }
  c.stroke()
}

/** La vuelve a tocar mientras la lámpara respira con ella. */
function canta(muestras, fs) {
  if (calma || !app.escena) return
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const b = ctx.createBuffer(1, muestras.length, fs)
    b.getChannelData(0).set(muestras)
    const f = ctx.createBufferSource()
    f.buffer = b
    f.connect(ctx.destination)
    f.start()
    const t0 = ctx.currentTime
    let nivel = 0
    const paso = () => {
      const i = Math.floor((ctx.currentTime - t0) * fs)
      if (i >= muestras.length) {
        app.escena.pulso(1)
        return ctx.close()
      }
      let s = 0
      for (let k = i; k < Math.min(muestras.length, i + 700); k++) s = Math.max(s, Math.abs(muestras[k]))
      nivel += (s - nivel) * 0.35
      app.escena.pulso(0.45 + Math.min(1, nivel * 2.4) * 0.95)
      requestAnimationFrame(paso)
    }
    paso()
  } catch {}
}

function deVoz(muestras, fs) {
  onda(muestras)
  const d = L.desdeVoz(muestras, fs, { colores: ['gris'], base: 'cilindro' })
  if (!d) return dice('No se oyó nada, inténtalo más cerca del micrófono.')
  const recorte = muestras.slice(0, fs * 6)
  setTimeout(async () => {
    dv.close()
    if (desde === 'taller' || !app.escena) {
      cambiaMia(L.resuelve(d))
      app.escena?.pon(app.mio)
      if (!app.escena) $('#taller').scrollIntoView()
    } else {
      scrollTo({ top: 0 })
      await nace(L.resuelve(d), { texto: 'Así se ve lo que dijiste.' })
    }
    canta(recorte, fs)
  }, calma ? 0 : 900)
}

$('#graba').onclick = async (e) => {
  const b = e.currentTarget
  let flujo
  try {
    flujo = await navigator.mediaDevices.getUserMedia({ audio: true })
  } catch {
    return dice('Aquí no se puede usar el micrófono, sube una nota de voz.')
  }
  const ctx = new (window.AudioContext || window.webkitAudioContext)()
  const nodo = ctx.createScriptProcessor(2048, 1, 1)
  const partes = []
  const junta = () => {
    const r = new Float32Array(partes.reduce((s, x) => s + x.length, 0))
    let k = 0
    for (const x of partes) {
      r.set(x, k)
      k += x.length
    }
    return r
  }
  b.disabled = true
  nodo.onaudioprocess = (ev) => {
    partes.push(new Float32Array(ev.inputBuffer.getChannelData(0)))
    const seg = (partes.length * 2048) / ctx.sampleRate
    onda(junta())
    dice(`Te escucho, ${Math.ceil(3 - seg) === 1 ? 'queda 1 segundo' : `quedan ${Math.max(0, Math.ceil(3 - seg))} segundos`}.`)
    if (seg >= 3) {
      nodo.onaudioprocess = null
      flujo.getTracks().forEach((t) => t.stop())
      const fs = ctx.sampleRate
      ctx.close()
      b.disabled = false
      dice('')
      deVoz(junta(), fs)
    }
  }
  ctx.createMediaStreamSource(flujo).connect(nodo)
  nodo.connect(ctx.destination)
}
$('#nota').onchange = async (e) => {
  const f = e.target.files[0]
  e.target.value = ''
  if (!f) return
  dice('Escuchando tu nota de voz…')
  try {
    const ctx = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 16000, 16000)
    const a = await ctx.decodeAudioData(await f.arrayBuffer())
    dice('')
    deVoz(a.getChannelData(0).slice(0, a.sampleRate * 8), a.sampleRate)
  } catch {
    dice('Ese archivo no se pudo leer, prueba con otra nota de voz.')
  }
}
