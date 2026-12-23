/* La pluma: tinta que carga cuando vas despacio, se adelgaza cuando corres y se corre un poquito en la fibra al soltar */
import { tope } from './util.js'

export const TINTA = '#2a160b'

export function pluma(c, pts, { desde = 1, color = TINTA, alfa = 1 } = {}) {
  c.save()
  c.strokeStyle = color
  c.globalAlpha *= alfa
  c.lineCap = 'round'
  for (let i = Math.max(1, desde); i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]]
    c.lineWidth = b.g
    c.beginPath()
    c.moveTo(a.x, a.y)
    c.lineTo(b.x, b.y)
    c.stroke()
  }
  c.restore()
}

/** La tinta se mete en la fibra: pelitos cortos a los lados y charcos donde la pluma se detuvo. */
export function corre(c, pts, p, semilla = 1) {
  let s = semilla * 9973
  const azar = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  c.save()
  c.strokeStyle = c.fillStyle = TINTA
  c.lineCap = 'round'
  for (let i = 2; i < pts.length; i += 2) {
    const a = pts[i]
    const r1 = azar()
    const r2 = azar()
    const r3 = azar()
    if (r1 > 0.62) continue
    const an = r2 * 6.283
    const l = a.g * (0.5 + r3 * 1.3) * p
    c.globalAlpha = 0.34 * (0.4 + r3 * 0.6)
    c.lineWidth = 0.5 + r1
    c.beginPath()
    c.moveTo(a.x, a.y)
    c.quadraticCurveTo(a.x + Math.cos(an) * l * 0.6, a.y + Math.sin(an) * l * 0.4, a.x + Math.cos(an + 0.5) * l, a.y + Math.sin(an + 0.5) * l)
    c.stroke()
    if ((a.v || 1) < 0.12 && r3 > 0.6) {
      c.globalAlpha = 0.5
      c.beginPath()
      c.arc(a.x, a.y, a.g * (0.5 + 0.35 * p), 0, 6.283)
      c.fill()
    }
  }
  c.restore()
}

/** Junta los puntos de un trazo desde el puntero. Pide al navegador los que se saltó y los que vienen. */
export function trazador(zona, { puede, alEmpezar, alMover, alTerminar }) {
  let trazo = null
  const local = (e) => ({ x: e.clientX, y: e.clientY, t: e.timeStamp })
  zona.addEventListener('pointerdown', (e) => {
    if (e.button || !puede()) return
    try {
      zona.setPointerCapture(e.pointerId)
    } catch {}
    trazo = [{ ...local(e), g: 3, v: 0 }]
    alEmpezar(trazo)
  })
  zona.addEventListener('pointermove', (e) => {
    if (!trazo) return
    const lista = e.getCoalescedEvents?.() || []
    const antes = trazo.length
    for (const q of lista.length ? lista : [e]) {
      const p = local(q)
      const a = trazo[trazo.length - 1]
      const l = Math.hypot(p.x - a.x, p.y - a.y)
      if (l < 1.5) continue
      const v = l / Math.max(1, p.t - a.t)
      p.g = a.g * 0.78 + tope(6.2 - v * 2.4, 1.7, 6) * 0.22
      p.v = v
      trazo.push(p)
    }
    // los que el navegador adivina: se pintan para que el dedo no le gane a la línea, pero no se guardan
    const u = trazo[trazo.length - 1]
    const adelante = (e.getPredictedEvents?.() || []).slice(0, 3).map((q) => ({ x: q.clientX, y: q.clientY, g: u.g * 0.9 }))
    alMover(trazo, antes, adelante)
  })
  for (const t of ['pointerup', 'pointercancel'])
    zona.addEventListener(t, () => {
      if (!trazo) return
      const l = trazo
      trazo = null
      alTerminar(l)
    })
  return { get activo() { return !!trazo }, cancela: () => (trazo = null) }
}
