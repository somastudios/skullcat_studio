/* La cadena del apagador. Cuelga de arriba, se mece con el scroll y se jala de verdad:
   si la bajas lo suficiente truena el clic y cambia la luz. También funciona con un toque o con el teclado. */
import { calma } from './util.js'
import { suena } from './sonido.js'

const N = 9
const LARGO = 50 / (N - 1)

export function cadena(boton, alJalar) {
  const svg = boton.querySelector('svg')
  const linea = svg.querySelector('path')
  const bola = svg.querySelector('circle')
  const P = Array.from({ length: N }, (_, i) => ({ x: 30, y: i * LARGO, a: 30, b: i * LARGO }))
  let marco = 0
  let mano = null
  let armada = true
  let quieta = 0

  const dibuja = () => {
    let d = `M${P[0].x} ${P[0].y - 20}L${P[0].x} ${P[0].y}`
    for (let i = 1; i < N - 1; i++) d += `Q${P[i].x.toFixed(1)} ${P[i].y.toFixed(1)} ${((P[i].x + P[i + 1].x) / 2).toFixed(1)} ${((P[i].y + P[i + 1].y) / 2).toFixed(1)}`
    d += `L${P[N - 1].x.toFixed(1)} ${P[N - 1].y.toFixed(1)}`
    linea.setAttribute('d', d)
    bola.setAttribute('cx', P[N - 1].x.toFixed(1))
    bola.setAttribute('cy', (P[N - 1].y + 5).toFixed(1))
  }

  function paso() {
    marco = 0
    let mueve = 0
    for (let i = 1; i < N; i++) {
      const p = P[i]
      const vx = (p.x - p.a) * 0.965
      const vy = (p.y - p.b) * 0.965
      p.a = p.x
      p.b = p.y
      p.x += vx
      p.y += vy + 0.62
      mueve += Math.abs(vx) + Math.abs(vy)
    }
    if (mano) {
      P[N - 1].x = mano.x
      P[N - 1].y = mano.y
    }
    const estira = mano ? 1 + Math.max(0, mano.y - 50) / 90 : 1
    for (let v = 0; v < 8; v++)
      for (let i = 1; i < N; i++) {
        const [a, b] = [P[i - 1], P[i]]
        const dx = b.x - a.x
        const dy = b.y - a.y
        const l = Math.hypot(dx, dy) || 1
        const k = (l - LARGO * estira) / l
        const fijoA = i === 1
        const fijoB = mano && i === N - 1
        if (!fijoA) {
          a.x += dx * k * (fijoB ? 1 : 0.5)
          a.y += dy * k * (fijoB ? 1 : 0.5)
        }
        if (!fijoB) {
          b.x -= dx * k * (fijoA ? 1 : 0.5)
          b.y -= dy * k * (fijoA ? 1 : 0.5)
        }
      }
    dibuja()
    quieta = mueve < 0.12 && !mano ? quieta + 1 : 0
    if (quieta < 12) marco = requestAnimationFrame(paso)
  }
  const anda = () => {
    quieta = 0
    if (!marco && !calma) marco = requestAnimationFrame(paso)
  }

  // Las coordenadas del dibujo dentro del botón
  const aqui = (e) => {
    const r = svg.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * 60, y: ((e.clientY - r.top) / r.height) * 96 }
  }
  let inicio = null
  boton.addEventListener('pointerdown', (e) => {
    if (calma || e.button) return
    const q = aqui(e)
    inicio = { x: q.x, y: q.y, jalo: false }
    armada = true
    mano = { x: P[N - 1].x, y: P[N - 1].y }
    boton.setPointerCapture(e.pointerId)
    anda()
  })
  boton.addEventListener('pointermove', (e) => {
    if (!inicio) return
    const q = aqui(e)
    const dy = Math.max(-8, q.y - inicio.y)
    mano.x = 30 + (q.x - inicio.x) * 0.7
    mano.y = 50 + (dy > 0 ? 34 * (1 - Math.exp(-dy / 30)) : dy)
    if (dy > 20 && armada) {
      armada = false
      inicio.jalo = true
      suena.clic()
      alJalar()
    }
    anda()
  })
  const suelta = () => {
    if (!inicio) return
    const jalo = inicio.jalo
    inicio = null
    mano = null
    anda()
    if (jalo) {
      // el clic que manda el navegador al soltar no cuenta dos veces
      boton.dataset.jalada = '1'
      setTimeout(() => delete boton.dataset.jalada, 60)
    }
  }
  boton.addEventListener('pointerup', suelta)
  boton.addEventListener('pointercancel', suelta)
  boton.addEventListener('click', () => {
    if (boton.dataset.jalada) return
    api.jala()
    alJalar()
  })

  const api = {
    /** Se jala sola: para el teclado, un toque o la intro. */
    jala() {
      suena.clic()
      if (calma) return
      mano = { x: 30, y: 74 }
      anda()
      setTimeout(() => {
        mano = null
        anda()
      }, 110)
    },
    mece(v) {
      if (calma || Math.abs(v) < 2) return
      P[N - 1].a += Math.max(-3, Math.min(3, v * 0.03))
      anda()
    },
  }
  dibuja()
  return api
}
