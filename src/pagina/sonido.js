/* Sonido hecho con ruido y osciladores: lápiz, apagador, papel, sello y la impresora de fondo.
   No suena nada hasta que la persona toca la página, y se puede callar. */
import { calma, memoria, tope } from './util.js'

let ctx
let ruido
let salida
let lapiz
let motor
let rodando
let tubos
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

/** Un golpe de fierro contra fierro, como switch viejo. */
function fierro(t, g, x) {
  golpe({ hz: 610 * x, t, g, dura: 0.1, tipo: 'sine' })
  golpe({ hz: 1090 * x, t, g: g * 0.85, dura: 0.07, tipo: 'sine' })
  golpe({ hz: 1840 * x, t, g: g * 0.6, dura: 0.05, tipo: 'sine' })
  golpe({ hz: 152 * x, t, g: g * 1.6, dura: 0.17, tipo: 'sine' })
  soplo({ hz: 2300, q: 0.5, t, g: g * 1.5, dura: 0.02, ataque: 0.001 })
}

export const suena = {
  despierta: abre,
  raya(v) {
    if (abre()) lapiz.gain.setTargetAtTime(tope(v * 0.05, 0, 0.075), ctx.currentTime, 0.03)
  },
  clic() {
    if (!abre()) return
    fierro(0, 0.05, 1.06)
    fierro(0.034, 0.026, 1.24)
  },
  tope() {
    if (abre()) golpe({ hz: 1250, g: 0.025, dura: 0.012, tipo: 'triangle' })
  },
  papel() {
    if (abre()) soplo({ hz: 1500, sube: 2.4, g: 0.07, dura: 0.34, ataque: 0.09 })
  },
  /** La luz que corre por el cable y prende la que sigue. Solo si la persona ya tocó la página: esto pasa al bajar. */
  corriente() {
    if (ctx?.state !== 'running') return
    const x = 0.9 + Math.random() * 0.2
    soplo({ hz: 420 * x, sube: 4.2, q: 5, g: 0.05, dura: 0.36, ataque: 0.05 })
    soplo({ hz: 380 * x, sube: 5.5, q: 5, g: 0.06, dura: 0.44, ataque: 0.2, t: 0.4 })
    fierro(0.84, 0.05, x) // el mismo switch de la apertura: así suena que algo se prende aquí
    golpe({ hz: 120, g: 0.05, dura: 0.2, tipo: 'sawtooth', baja: 0.98, t: 0.85 })
  },
  /** El foco que rueda en la mesa, según qué tan rápido va. */
  rueda(v) {
    if (!v && !rodando) return
    if (!rodando) {
      if (ctx?.state !== 'running') return
      const f = ctx.createBufferSource()
      const b = ctx.createBiquadFilter()
      const a = ctx.createGain()
      f.buffer = ruido
      f.loop = true
      b.type = 'bandpass'
      b.Q.value = 0.6
      a.gain.value = 0
      f.connect(b).connect(a).connect(salida)
      f.start()
      rodando = { a, b }
    }
    const k = tope(Math.abs(v) / 7, 0, 1)
    rodando.a.gain.setTargetAtTime(k * 0.5, ctx.currentTime, 0.04)
    rodando.b.frequency.setTargetAtTime(320 + 520 * k, ctx.currentTime, 0.05)
  },
  /** Una letra del letrero: truena su switch y su tubo se queda zumbando. Cada una le suma al zumbido. */
  letra(n) {
    if (ctx?.state !== 'running') return
    const x = 0.9 + Math.random() * 0.2
    fierro(0, 0.055, x)
    fierro(0.014, 0.016, x)
    if (!tubos) {
      const o = ctx.createOscillator()
      const a = ctx.createGain()
      o.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(10), new Float32Array([0, 1, 0.6, 0.45, 0.34, 0.24, 0.18, 0.12, 0.09, 0.06])))
      o.frequency.value = 120
      a.gain.value = 0
      o.connect(a).connect(salida)
      o.start()
      tubos = { o, a }
    }
    tubos.a.gain.setTargetAtTime(0.0022 * n, ctx.currentTime, 0.03)
  },
  /** El zumbido se apaga y lo que queda es el gato: pulsos cortos, unos 26 por segundo, más graves cuando saca el aire. */
  ronronea(seg = 2.4) {
    if (tubos) {
      tubos.a.gain.setTargetAtTime(0, ctx.currentTime, 0.3)
      tubos.o.stop(ctx.currentTime + 2)
      tubos = null
    }
    if (ctx?.state !== 'running') return
    const t0 = ctx.currentTime + 0.05
    const f = ctx.createBiquadFilter()
    const a = ctx.createGain()
    f.type = 'lowpass'
    f.frequency.value = 900
    a.gain.value = 0
    f.connect(a).connect(salida)
    const fuentes = [88, 176, 292, 455].map((hz, i) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.frequency.value = hz
      g.gain.value = [1, 0.95, 0.8, 0.5][i]
      o.connect(g).connect(f)
      return o
    })
    const aire = ctx.createBufferSource()
    aire.buffer = ruido
    aire.loop = true
    aire.connect(f)
    for (let t = 0; t < seg;) {
      const c = (t + 0.05) % 1.52
      const saca = c < 0.86
      const k = saca ? Math.sin((Math.PI * c) / 0.86) ** 0.45 : c > 0.93 ? 0.55 * Math.sin((Math.PI * (c - 0.93)) / 0.59) ** 0.45 : 0
      a.gain.setValueAtTime(0.0001, t0 + t)
      a.gain.linearRampToValueAtTime(0.0001 + 0.12 * k * (0.85 + Math.random() * 0.3) * tope(t / 0.4, 0, 1) * tope((seg - t) / 0.5, 0, 1), t0 + t + 0.003)
      a.gain.exponentialRampToValueAtTime(0.0002, t0 + t + 0.032)
      t += (saca ? 0.0382 : 0.0411) * (0.97 + Math.random() * 0.06)
    }
    for (const x of [aire, ...fuentes]) (x.start(t0), x.stop(t0 + seg + 0.1))
  },
  /** Se va la luz: truena y se apaga. */
  truena() {
    if (ctx?.state !== 'running') return
    soplo({ hz: 5200, q: 0.4, g: 0.12, dura: 0.05, ataque: 0.002 })
    golpe({ hz: 78, g: 0.32, dura: 0.24, tipo: 'sine', baja: 0.5 })
  },
  /** Una hoja gruesa que se levanta y se para. */
  hoja() {
    if (ctx?.state !== 'running') return
    const x = 0.85 + Math.random() * 0.3
    soplo({ hz: 520 * x, sube: 3.1, q: 0.5, g: 0.075, dura: 0.42, ataque: 0.16 })
    soplo({ hz: 3400 * x, sube: 0.7, q: 0.9, g: 0.016, dura: 0.3, ataque: 0.08, t: 0.05 })
    golpe({ hz: 96 * x, g: 0.11, dura: 0.09, tipo: 'sine', baja: 0.6, t: 0.36 })
  },
  /** El sello, pero solo si la persona ya tocó la página: este cae al bajar. */
  estampa() {
    if (ctx?.state === 'running') this.sello()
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
  /** Al apagar la lámpara amanece: dos pajaritos, uno cerca y otro lejos. */
  amanece() {
    if (ctx?.state !== 'running') return
    const x = 0.92 + Math.random() * 0.16
    for (const [t, hz, baja, g] of [[0.55, 3300, 1.32, 0.012], [0.66, 4100, 0.8, 0.011], [0.76, 3500, 1.28, 0.012], [1.25, 2700, 1.4, 0.005], [1.36, 3500, 0.78, 0.005], [1.62, 3400, 1.3, 0.009], [1.72, 4200, 0.76, 0.009]]) golpe({ t, hz: hz * x, baja, g, dura: 0.075, tipo: 'sine' })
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
