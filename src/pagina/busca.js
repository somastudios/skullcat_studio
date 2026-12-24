/* Después de los créditos: la mesa del taller. El foco se queda donde lo dejes, y la sombra de la impresión que salió mal solo es un gato desde un lugar.
   Son cuadros ya rendidos, uno por cada lugar del foco. Aquí nomás se escoge cuál va, así que corre igual en cualquier teléfono.
   Al encontrarlo la sombra cobra vida y se va la luz, igual que en la apertura. */
import { app } from './app.js'
import { irA } from './coreografia.js'
import { suena } from './sonido.js'
import { $, calma, raiz, tope, vibra } from './util.js'

const RUTA = './cuaderno/mesa/'
const EMPIEZA = 1.5 // dónde está el foco al llegar: de un lado, donde todavía se ve completo
const poca = Boolean(navigator.connection?.saveData) || /2g|3g/.test(navigator.connection?.effectiveType || '')

export async function abre(caja) {
  const mesa = $('#mesa-taller')
  const lienzo = $('canvas', mesa)
  const cx = lienzo.getContext('2d', { alpha: false })
  const v = $('video', mesa)
  const dice = $('#busca-dice')
  const L = await (await fetch(RUTA + 'lugares.json')).json() // en qué lugar está el foco en cada cuadro
  const n = L.length
  const I = new Array(n)
  const cerca = (x) => {
    let a = 0
    let b = n - 1
    while (b - a > 1) {
      const m = (a + b) >> 1
      L[m] > x ? (b = m) : (a = m)
    }
    return x - L[a] < L[b] - x ? a : b
  }
  let d = EMPIEZA
  let vel = 0
  let dedo = null
  let toco = false
  let puesto = 0 // cuánto lleva quieto en su lugar
  let vive = false
  let va = -1
  let marco = 0
  let antes = 0
  let desde = 0
  let seVe = false

  // ── Los cuadros: primero el que se ve, luego uno de cada cuatro, y al final los de en medio ──
  async function trae(i) {
    if (I[i]) return
    const r = await fetch(`${RUTA}${String(i).padStart(3, '0')}.webp`)
    if (!r.ok) throw new Error(r.status)
    I[i] = await createImageBitmap(await r.blob())
    if (Math.abs(i - cerca(d)) < 4) (va = -1), pide()
  }
  const primero = cerca(d)
  const gato = cerca(0)
  const orden = [primero, gato, ...[...I.keys()].filter((i) => i !== primero && i !== gato && (!poca || i % 3 === 0)).sort((a, b) => Boolean(a % 4) - Boolean(b % 4) || Math.abs(a - primero) - Math.abs(b - primero))]
  let sigue = 0
  const jala = async () => {
    while (sigue < orden.length) await trae(orden[sigue++]).catch(() => {})
  }
  await trae(orden[sigue++])
  caja.hidden = false
  for (let k = 0; k < 4; k++) jala()

  function pinta() {
    const c = cerca(d)
    let i = c
    for (let k = 0; !I[i] && k < n; k++) i = I[c - k] ? c - k : I[c + k] ? c + k : i
    if (i === va || !I[i]) return
    va = i
    cx.drawImage(I[i], 0, 0, lienzo.width, lienzo.height)
    mesa.setAttribute('aria-valuenow', Math.round(d * 100))
  }

  // ── La sombra cobra vida ──
  async function revive() {
    vive = true
    d = 0
    va = -1
    pinta()
    caja.classList.add('hallado')
    vibra(18)
    suena.rueda(0)
    mesa.setAttribute('aria-valuetext', 'Lo encontraste, la sombra es un gato')
    if (calma) return acaba()
    try {
      v.currentTime = 0
      v.muted = suena.callado
      await v.play().catch(() => ((v.muted = true), v.play())) // hay teléfonos que solo lo dejan correr sin sonido
      caja.classList.add('vive')
    } catch {
      acaba() // y otros que ni así: se queda la sombra puesta
    }
  }
  const acaba = () => caja.classList.add('acabo')
  v.onended = acaba
  function otraVez() {
    caja.classList.remove('vive', 'acabo', 'hallado')
    mesa.removeAttribute('aria-valuetext')
    vive = false
    puesto = 0
    d = L[n - 1]
    vel = -3.4
    toco = true
    pide()
  }
  $('#busca-otra').onclick = () => (otraVez(), mesa.focus({ preventScroll: true }))
  // se fue la luz: prenderla es volver a empezar
  $('#busca-prende').onclick = async () => {
    app.cuaderno?.apagaTodo()
    raiz.classList.add('naciendo')
    irA('portada', { ya: true })
    if (app.cuaderno) await app.cuaderno.nace()
    raiz.classList.remove('naciendo')
    otraVez()
    vel = 0
    d = EMPIEZA
  }

  // ── El foco pesa, rueda y se va quedando. Cerca de su lugar hay una veta en la madera que lo jala ──
  function paso(dt, t) {
    if (dedo) return
    if (!toco) { // te invita: se mece tantito
      if (t > 900 && !calma) d = EMPIEZA + 0.16 * Math.sin((t - 900) / 420) * Math.min(1, (t - 900) / 900)
      return
    }
    const iman = Math.exp(-((d / 0.3) ** 2))
    vel += (-d * 46 * iman - vel * (1.25 + 5.5 * iman)) * dt
    d += vel * dt
    if (d < L[0]) (d = L[0]), (vel = Math.abs(vel) * 0.45)
    if (d > L[n - 1]) (d = L[n - 1]), (vel = -Math.abs(vel) * 0.45)
    puesto = Math.abs(d) < 0.022 && Math.abs(vel) < 0.1 ? puesto + dt : 0
    if (puesto > 0.22) revive()
  }
  const quieto = () => toco && !dedo && Math.abs(vel) < 0.02 && Math.abs(d) > 0.45
  function cuadro(t) {
    marco = 0
    const dt = Math.min(0.05, antes ? (t - antes) / 1000 : 0.016)
    antes = t
    if (!desde) desde = t
    if (vive || !seVe) return void (antes = 0)
    for (let k = 0; k < 2; k++) if (!vive) paso(dt / 2, t - desde)
    pinta()
    suena.rueda(vive ? 0 : dedo ? dedo.v : toco ? vel : 0)
    if (quieto()) antes = 0
    else pide()
  }
  function pide() {
    if (!marco && seVe && !vive) marco = requestAnimationFrame(cuadro)
  }
  new IntersectionObserver(([e]) => {
    seVe = e.isIntersecting
    if (!seVe) suena.rueda(0)
    pide()
  }, { threshold: 0.25 }).observe(mesa)

  // ── El dedo: de lado mueve el foco, para arriba y para abajo sigue siendo la página ──
  const porDm = () => (lienzo.getBoundingClientRect().width / 720) * 244 // para que el foco vaya debajo del dedo
  mesa.addEventListener('pointerdown', (e) => {
    if (vive || dedo || e.target.closest('button')) return
    suena.despierta()
    dedo = { id: e.pointerId, x: e.clientX, d, t: e.timeStamp, v: 0 }
    toco = true
    mesa.setPointerCapture?.(e.pointerId)
    pide()
  })
  mesa.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dedo?.id) return
    const quiere = tope(dedo.d + (e.clientX - dedo.x) / porDm(), L[0], L[n - 1])
    dedo.v = dedo.v * 0.7 + ((quiere - d) / Math.max(0.004, (e.timeStamp - dedo.t) / 1000)) * 0.3
    dedo.t = e.timeStamp
    d = quiere
  })
  const suelta = (e) => {
    if (e.pointerId !== dedo?.id) return
    vel = e.timeStamp - dedo.t < 80 ? tope(dedo.v, -9, 9) : 0
    dedo = null
    pide()
  }
  for (const q of ['pointerup', 'pointercancel', 'lostpointercapture']) mesa.addEventListener(q, suelta)
  mesa.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]
    if (!k || vive || e.target !== mesa) return
    e.preventDefault()
    toco = true
    vel += k * 1.1
    pide()
  })
  dice.textContent = 'Aquí hay un gato, mueve el foco'
  /** Para las pruebas. */
  return { pon: (x) => ((d = x), (vel = 0), (toco = true), pide()), get d() { return d }, get vive() { return vive }, get listos() { return I.filter(Boolean).length }, cuantos: orden.length }
}
