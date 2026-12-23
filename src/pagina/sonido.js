/* Sonido hecho con ruido y osciladores: lápiz, apagador, papel, sello y la impresora de fondo.
   No suena nada hasta que la persona toca la página, y se puede callar. */
import { calma, memoria, tope } from './util.js'

let ctx
let ruido
let salida
let lapiz
let motor
let callado = memoria.lee('callado', false)

function abre() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume()
    return ctx
  }
  if (calma) return null
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)()
  } catch {
    return null
  }
  salida = ctx.createGain()
  salida.gain.value = callado ? 0 : 1
  salida.connect(ctx.destination)
  ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const d = ruido.getChannelData(0)
  let u = 0
  for (let i = 0; i < d.length; i++) d[i] = u = u * 0.72 + (Math.random() * 2 - 1) * 0.28
  const f = ctx.createBufferSource()
  f.buffer = ruido
  f.loop = true
  const filtro = ctx.createBiquadFilter()
  filtro.type = 'bandpass'
  filtro.frequency.value = 2600
  filtro.Q.value = 0.8
  lapiz = ctx.createGain()
  lapiz.gain.value = 0
  f.connect(filtro).connect(lapiz).connect(salida)
  f.start()
  return ctx
}

function golpe({ hz = 1900, t = 0, g = 0.09, dura = 0.022, tipo = 'square', baja = 1 }) {
  const o = ctx.createOscillator()
  const a = ctx.createGain()
  const t0 = ctx.currentTime + t
  o.type = tipo
  o.frequency.setValueAtTime(hz, t0)
  if (baja !== 1) o.frequency.exponentialRampToValueAtTime(hz * baja, t0 + dura)
  a.gain.setValueAtTime(g, t0)
  a.gain.exponentialRampToValueAtTime(0.0001, t0 + dura)
  o.connect(a).connect(salida)
  o.start(t0)
  o.stop(t0 + dura + 0.01)
}
function soplo({ hz = 1200, q = 0.6, g = 0.08, dura = 0.25, t = 0, sube = 1, ataque = 0.03 }) {
  const f = ctx.createBufferSource()
  f.buffer = ruido
  const b = ctx.createBiquadFilter()
  const a = ctx.createGain()
  const t0 = ctx.currentTime + t
  b.type = 'bandpass'
  b.Q.value = q
  b.frequency.setValueAtTime(hz, t0)
  b.frequency.exponentialRampToValueAtTime(hz * sube, t0 + dura)
  a.gain.setValueAtTime(0.0001, t0)
  a.gain.exponentialRampToValueAtTime(g, t0 + ataque)
  a.gain.exponentialRampToValueAtTime(0.0001, t0 + dura)
  f.connect(b).connect(a).connect(salida)
  f.start(t0, Math.random())
  f.stop(t0 + dura + 0.02)
}

export const suena = {
  despierta: abre,
  raya(v) {
    if (abre()) lapiz.gain.setTargetAtTime(tope(v * 0.05, 0, 0.075), ctx.currentTime, 0.03)
  },
  clic() {
    if (!abre()) return
    golpe({ hz: 1900, g: 0.09 })
    golpe({ hz: 900, g: 0.06, t: 0.028 })
  },
  tope() {
    if (abre()) golpe({ hz: 1250, g: 0.025, dura: 0.012, tipo: 'triangle' })
  },
  papel() {
    if (abre()) soplo({ hz: 1500, sube: 2.4, g: 0.07, dura: 0.34, ataque: 0.09 })
  },
  /** El papel que se quema: un soplo que sube y chasquidos. Solo si la persona ya tocó la página: esto también pasa al bajar. */
  quema() {
    if (ctx?.state !== 'running') return
    soplo({ hz: 700, sube: 3.4, q: 0.5, g: 0.05, dura: 1, ataque: 0.14 })
    for (let i = 0; i < 16; i++) golpe({ hz: 1500 + Math.random() * 3200, t: 0.06 + Math.random() * 0.84, g: 0.006 + Math.random() * 0.018, dura: 0.005 + Math.random() * 0.012 })
  },
  /** El sello, pero solo si la persona ya tocó la página: este cae al bajar. */
  estampa() {
    if (ctx?.state === 'running') this.sello()
  },
  /** La tinta que entra al papel. */
  moja() {
    if (ctx?.state === 'running') soplo({ hz: 2300, sube: 0.32, q: 0.7, g: 0.045, dura: 0.9, ataque: 0.16 })
  },
  sello() {
    if (!abre()) return
    golpe({ hz: 130, g: 0.5, dura: 0.16, tipo: 'sine', baja: 0.4 })
    soplo({ hz: 420, g: 0.16, dura: 0.12, ataque: 0.005 })
    soplo({ hz: 2400, g: 0.03, dura: 0.22, t: 0.12 })
  },
  /** El zumbido suave de la impresora mientras crece la lámpara. */
  imprime(si) {
    if (!si) {
      if (motor) {
        motor.a.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.12)
        const m = motor
        setTimeout(() => m.o.forEach((o) => o.stop()), 700)
        motor = null
      }
      return
    }
    if (motor || !abre()) return
    const a = ctx.createGain()
    a.gain.value = 0.0001
    a.gain.setTargetAtTime(0.018, ctx.currentTime, 0.1)
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 900
    f.connect(a).connect(salida)
    const o = [148, 222.6, 297].map((hz, i) => {
      const x = ctx.createOscillator()
      x.type = i ? 'sine' : 'sawtooth'
      x.frequency.value = hz
      const v = ctx.createOscillator()
      const vg = ctx.createGain()
      v.frequency.value = 5.4 + i * 1.7
      vg.gain.value = 9 + i * 5
      v.connect(vg).connect(x.frequency)
      v.start()
      x.connect(f)
      x.start()
      return x
    })
    motor = { a, o }
  },
  /** Una nota que sube, para cuando se prende una luz en el gato. */
  luz(n = 0) {
    if (!abre()) return
    const hz = 392 * Math.pow(2, [0, 4, 7, 11, 14][n % 5] / 12)
    golpe({ hz, g: 0.05, dura: 0.9, tipo: 'sine' })
    golpe({ hz: hz * 2.01, g: 0.018, dura: 0.5, tipo: 'sine' })
  },
  get callado() {
    return callado
  },
  calla(si) {
    callado = si
    memoria.pon('callado', si)
    if (salida) salida.gain.setTargetAtTime(si ? 0 : 1, ctx.currentTime, 0.03)
  },
}
addEventListener('pointerdown', abre, { once: true, passive: true })
